import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { CloudinaryModule } from '../cloudinary/cloudinary.module';
import { ProductManagementGuard } from './guards/product-management.guard';

@Module({
  imports: [AuthModule, CloudinaryModule],
  providers: [ProductsService, ProductManagementGuard],
  controllers: [ProductsController],
})
export class ProductsModule {}
