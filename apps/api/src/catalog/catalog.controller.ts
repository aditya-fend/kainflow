import { Controller, Get, Param, Query } from '@nestjs/common';
import { Public } from '../auth/auth.decorators';
import { CatalogService } from './catalog.service';
import type { FabricListResponse, PublicFabric } from './catalog.types';
import { ListFabricsQueryDto } from './dto/list-fabrics-query.dto';

@Public()
@Controller('catalog/fabrics')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get()
  listFabrics(@Query() query: ListFabricsQueryDto): Promise<FabricListResponse> {
    return this.catalogService.listFabrics(query);
  }

  @Get(':slug')
  getFabricBySlug(@Param('slug') slug: string): Promise<PublicFabric> {
    return this.catalogService.getFabricBySlug(slug);
  }
}
