// ============================================================================
// FILE: /apps/api/src/modules/products/products.module.ts
// ============================================================================

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductsService } from './products.service';
import { ProductsController } from './products.controller';
import { Product } from './entities/product.entity';
import { ProductHistory } from './entities/product-history.entity';
import { Opportunity } from '../opportunities/entities/opportunity.entity';
import { Membership } from '../tenancy/entities/membership.entity';
import { MeteringModule } from '../metering/metering.module';
import { HuggingFaceClientService } from './huggingface-client.service';
import { MeteredAiService } from './metered-ai.service';

@Module({
  // Opportunity and Membership are read-only here. MeteringModule is asked
  // before every AI call.
  imports: [TypeOrmModule.forFeature([Product, ProductHistory, Opportunity, Membership]), MeteringModule],
  controllers: [ProductsController],
  providers: [ProductsService, HuggingFaceClientService, MeteredAiService],
  exports: [ProductsService],
})
export class ProductsModule {}
