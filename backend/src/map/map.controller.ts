import { Role } from '@prisma/client';
import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { Roles } from '../auth/roles/role.decorator';
import { MapService } from './map.service';
import { CreateMapDto } from './dto/create-map.dto';
import { UpdateMapDto } from './dto/update-map.dto';

@Controller('map')
@Roles(Role.ADMIN, Role.TRIPCOORD)
export class MapController {
  constructor(private readonly mapService: MapService) {}

  @Post()
  async create(@Body() createMapDto: CreateMapDto) {
    return this.mapService.create(createMapDto);
  }

  @Get()
  async findAll() {
    return this.mapService.findAll();
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.mapService.findOne(+id);
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() updateMapDto: UpdateMapDto) {
    return this.mapService.update(+id, updateMapDto);
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    return this.mapService.remove(+id);
  }
}
