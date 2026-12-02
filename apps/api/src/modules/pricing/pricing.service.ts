// ============================================================================
// FILE: /apps/api/src/modules/pricing/pricing.service.ts
// ============================================================================
// The data layer for Feature 5 (absorbs BZ 26 price suggestion + BZ 145
// pricing alerts) and the bundle/upsell generator (BZ 36). Read-only: it
// gathers the owner's products, feeds the pure engines, and returns the
// verdict. Zero-trust: every query is scoped by userId.

import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from '../products/entities/product.entity';
import { AnalyzePricingDto } from './dto/analyze-pricing.dto';
import { estimateElasticity, PriceObservation } from './engine/price-elasticity';
import { ElasticityResult } from './engine/price-elasticity';
import {
  generateBundleAndUpsellSuggestions,
  BundleUpsellResult,
  ProductForBundling,
} from './engine/bundle-upsell';

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

@Injectable()
export class PricingService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
  ) {}

  async analyzeProduct(userId: string, productId: string, dto: AnalyzePricingDto): Promise<ElasticityResult> {
    const product = await this.productRepository.findOne({ where: { id: productId, userId } });
    if (!product) {
      throw new NotFoundException('Product with id ' + productId + ' not found');
    }

    // Observations: request body wins; otherwise the stored experiment log.
    let observations: PriceObservation[] = Array.isArray(dto?.observations) ? dto.observations : [];
    if (!observations.length) {
      const stored = product.metadata?.['pricingObservations'];
      if (Array.isArray(stored)) {
        observations = stored.filter((o: any) => o && typeof o === 'object').map((o: any) => ({
          beforePrice: num(o.beforePrice),
          afterPrice: num(o.afterPrice),
          unitsBefore: num(o.unitsBefore),
          unitsAfter: num(o.unitsAfter),
        }));
      }
    }

    const currentPrice = num(dto?.currentPrice) || num(product.salePrice) || num(product.price);
    // Units per period: explicit request wins; orders over the product's
    // lifetime is the honest fallback (a conservative average, not a peak).
    const unitsPerPeriod = num(dto?.unitsPerPeriod) || Math.max(1, product.orders || 0);
    const storedCost = num(product.pricing?.costPerUnit ?? product.pricing?.cost);
    const costPerUnit = dto?.costPerUnit != null ? num(dto.costPerUnit) : storedCost > 0 ? storedCost : null;

    return estimateElasticity(observations, {
      price: currentPrice,
      unitsPerPeriod,
      costPerUnit,
    });
  }

  async suggestBundles(userId: string): Promise<BundleUpsellResult> {
    const products = await this.productRepository.find({ where: { userId } });
    const forEngine: ProductForBundling[] = products.map((p) => {
      const storedCost = num(p.pricing?.costPerUnit ?? p.pricing?.cost);
      return {
        id: p.id,
        name: p.name,
        price: num(p.salePrice) || num(p.price),
        costPerUnit: storedCost > 0 ? storedCost : null,
        orders: num(p.orders),
        categories: p.categories ?? null,
      };
    });
    return generateBundleAndUpsellSuggestions(forEngine);
  }
}
