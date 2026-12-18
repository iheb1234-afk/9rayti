import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard, Roles } from '../common/roles';
import { RequestsService } from '../requests/requests.service';
import { ContactPatchDto, RequestsQuery, ResolveDto, SubjectDto, SubjectPatchDto } from './admin.dto';
import { AdminService } from './admin.service';

@ApiTags('Administration')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Roles('admin')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly requests: RequestsService,
  ) {}

  @Get('overview')
  overview() {
    return this.admin.overview();
  }

  @Get('tutors/pending')
  pending() {
    return this.admin.pendingTutors();
  }

  @Post('tutors/:id/validate')
  validate(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.validate(id);
  }

  // Signalements
  @Get('reports')
  reports() {
    return this.requests.reports();
  }

  @Post('reports/:id/resolve')
  @HttpCode(200)
  resolve(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ResolveDto) {
    return this.requests.resolveReport(id, dto.decision, dto.note);
  }

  // Cours et paiements
  @Get('requests')
  list(@Query() q: RequestsQuery) {
    return this.requests.adminList(q);
  }

  // Matières
  @Get('subjects')
  subjects() {
    return this.admin.listSubjects();
  }

  @Post('subjects')
  addSubject(@Body() dto: SubjectDto) {
    return this.admin.addSubject(dto);
  }

  @Patch('subjects/:id')
  updateSubject(@Param('id', ParseIntPipe) id: number, @Body() dto: SubjectPatchDto) {
    return this.admin.updateSubject(id, dto);
  }

  // Messages de la page Contact
  @Get('contact')
  contact() {
    return this.admin.contactMessages();
  }

  @Patch('contact/:id')
  setContact(@Param('id', ParseIntPipe) id: number, @Body() dto: ContactPatchDto) {
    return this.admin.setContactStatus(id, dto.status);
  }
}
