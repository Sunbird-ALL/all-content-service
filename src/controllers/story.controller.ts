import {
  Controller,
  Get,
  HttpStatus,
  Param,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { FastifyReply } from 'fastify';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from 'src/auth/auth.guard';
import {
  ResourceNotFoundException,
  ValidationException,
} from 'src/common/exceptions/api.exceptions';
import {
  STORY_LEVELS,
  StoryService,
  isLanguageCode,
} from 'src/services/story.service';

/**
 * Login stories: one story read aloud before the learner's activity.
 * Audio and cover come back as bucket paths; the app adds the host.
 */
@ApiTags('story')
@ApiBearerAuth('access-token')
@Controller('story')
@UseGuards(JwtAuthGuard)
export class StoryController {
  constructor(private readonly storyService: StoryService) {}

  @ApiOperation({
    summary: 'A random story at a level',
    description:
      'Picks any one live story in the language at the level, and returns it with its pages.',
  })
  @ApiQuery({ name: 'language', example: 'en', required: true })
  @ApiQuery({
    name: 'level',
    example: 1,
    required: true,
    description: '1 to 4',
  })
  @ApiResponse({ status: 200, description: 'One story with its pages.' })
  @ApiResponse({
    status: 400,
    description: 'language or level is missing or invalid.',
  })
  @ApiResponse({
    status: 404,
    description: 'No story at that level in that language.',
  })
  @Get('random')
  async random(
    @Res() response: FastifyReply,
    @Query('language') language?: string,
    @Query('level') level?: string,
  ) {
    const lang = (language ?? '').trim();
    const lvl = Number(level);
    const errors = [
      ...(isLanguageCode(lang)
        ? []
        : [
            {
              field: 'language',
              message: 'language must be a two-letter code such as "en".',
            },
          ]),
      ...((STORY_LEVELS as readonly number[]).includes(lvl)
        ? []
        : [{ field: 'level', message: 'level must be 1, 2, 3 or 4.' }]),
    ];
    if (errors.length)
      throw new ValidationException('Invalid story request.', errors);

    const story = await this.storyService.findRandom(lang, lvl);
    if (!story)
      throw new ResourceNotFoundException(
        `No story at level ${lvl} in "${lang}".`,
      );
    return response
      .status(HttpStatus.OK)
      .send({ status: 'success', data: story });
  }

  @ApiOperation({
    summary: 'One story by id',
    description:
      'The story with its pages, for reopening a story part-way through.',
  })
  @ApiParam({ name: 'id', description: 'The story collectionId.' })
  @ApiResponse({ status: 200, description: 'One story with its pages.' })
  @ApiResponse({ status: 404, description: 'No story with that id.' })
  @Get(':id')
  async byId(@Res() response: FastifyReply, @Param('id') id: string) {
    const story = await this.storyService.findById(id);
    if (!story) throw new ResourceNotFoundException(`No story "${id}".`);
    return response
      .status(HttpStatus.OK)
      .send({ status: 'success', data: story });
  }
}
