import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { CloudinaryModule } from '../cloudinary/cloudinary.module';
import { ProductManagementGuard } from './guards/product-management.guard';
import { RecommandationsModule } from '../recommandations/recommandations.module';

@Module({
  imports: [AuthModule, CloudinaryModule, RecommandationsModule],
  providers: [ProductsService, ProductManagementGuard],
  controllers: [ProductsController],
})
export class ProductsModule {}
