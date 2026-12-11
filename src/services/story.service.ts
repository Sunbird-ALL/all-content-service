import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { collection, collectionDocument } from 'src/schemas/collection.schema';
import { content, contentDocument } from 'src/schemas/content.schema';

/** Tag on every login-story collection and page. */
export const STORY_TAG = 'STORY';
/** contentType of a story page, and category of a story collection. */
export const STORY_TYPE = 'Story';
const LIVE = 'live';

/** Story levels, 1 (easiest) to 4. */
export const STORY_LEVELS = [1, 2, 3, 4] as const;

export const isLanguageCode = (value: string) => /^[a-z]{2}$/.test(value);

export const levelTag = (level: number) => `L${level}`;

/** One page as the app reads it. Paths are inside the content bucket; the app adds the host. */
export interface StoryPageView {
  number: number;
  text: string;
  audioPath?: string;
}

/** One story with its pages, as `GET /v1/story/random` and `GET /v1/story/:id` return it. */
export interface StoryView {
  id: string;
  language: string;
  number: number;
  title: string;
  level: number;
  author: string;
  translator?: string;
  imagePath?: string;
  pageCount: number;
  pages: StoryPageView[];
}

/** The level a story collection is tagged with (L1–L4), or 0. */
function levelOf(tags: string[] = []): number {
  const tag = tags.find((t) => /^L[1-4]$/.test(t));
  return tag ? Number(tag.slice(1)) : 0;
}

@Injectable()
export class StoryService {
  constructor(
    @InjectModel(collection.name)
    private collectionModel: Model<collectionDocument>,
    @InjectModel(content.name) private contentModel: Model<contentDocument>,
  ) {}

  /** Any one live story at the level, picked at random, with its pages. Null when there is none. */
  async findRandom(language: string, level: number): Promise<StoryView | null> {
    const [picked] = await this.collectionModel.aggregate([
      {
        $match: {
          tags: { $all: [STORY_TAG, levelTag(level)] },
          language,
          status: LIVE,
        },
      },
      { $sample: { size: 1 } },
      { $project: { _id: 0, collectionId: 1 } },
    ]);
    return picked ? this.findById(picked.collectionId) : null;
  }

  /** One story with its pages, by collectionId. Null for an unknown id or a story without pages. */
  async findById(id: string): Promise<StoryView | null> {
    const story: any = await this.collectionModel
      .findOne({ collectionId: id, tags: STORY_TAG, status: LIVE })
      .lean()
      .exec();
    if (!story) return null;

    const rows: any[] = await this.contentModel
      .find({ collectionId: id, contentType: STORY_TYPE })
      .sort({ contentIndex: 1 })
      .lean()
      .exec();
    const pages: StoryPageView[] = rows.map((row) => {
      const source =
        (row.contentSourceData ?? []).find(
          (s: any) => s?.language === story.language,
        ) ??
        row.contentSourceData?.[0] ??
        {};
      return {
        number: row.contentIndex,
        text: source.text ?? '',
        ...(source.audioUrl ? { audioPath: source.audioUrl } : {}),
      };
    });
    if (pages.length === 0) return null;

    return {
      id: story.collectionId,
      language: story.language,
      number: story.storyNo,
      title: story.name,
      level: levelOf(story.tags),
      author: story.author,
      ...(story.translator ? { translator: story.translator } : {}),
      ...(story.imagePath ? { imagePath: story.imagePath } : {}),
      pageCount: pages.length,
      pages,
    };
  }
}
