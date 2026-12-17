import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { Roles } from '../auth/auth.decorators';
import { Role } from '../generated/prisma/enums';
import { AdminService } from './admin.service';
import type {
  AdminVariantListResponse,
  DashboardSummaryResponse,
  VariantMovementsResponse,
} from './admin.types';
import { ListVariantsQueryDto } from './dto/list-variants-query.dto';

@Controller('admin')
@Roles(Role.ADMIN, Role.STAFF)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard/summary')
  getDashboardSummary(): Promise<DashboardSummaryResponse> {
    return this.adminService.getDashboardSummary();
  }

  @Get('variants')
  listVariants(
    @Query() query: ListVariantsQueryDto,
  ): Promise<AdminVariantListResponse> {
    return this.adminService.listVariants(query);
  }

  @Get('variants/:id/movements')
  getVariantMovements(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<VariantMovementsResponse> {
    return this.adminService.getVariantMovements(id);
  }
}
