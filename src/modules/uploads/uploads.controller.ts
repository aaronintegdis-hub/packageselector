import { Controller, Post, UploadedFile, UseInterceptors, Version } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('uploads')
@Controller({ path: 'uploads' })
export class UploadsController {
  @Post('blueprint')
  @Version('1')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Placeholder: upload a blueprint for later parsing' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  uploadBlueprint(@UploadedFile() _file: Express.Multer.File) {
    return { uploaded: true };
  }
}
