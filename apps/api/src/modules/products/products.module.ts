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
import { HuggingFaceClientService } from './huggingface-client.service';

@Module({
  // Opportunity is read-only here: the concept generator reads an
  // opportunity's brief to ground its output, it never writes to it.
  imports: [TypeOrmModule.forFeature([Product, ProductHistory, Opportunity])],
  controllers: [ProductsController],
  providers: [ProductsService, HuggingFaceClientService],
  exports: [ProductsService],
})
export class ProductsModule {}
