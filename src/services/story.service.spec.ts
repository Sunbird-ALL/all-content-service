import { Test } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { collection } from 'src/schemas/collection.schema';
import { content } from 'src/schemas/content.schema';
import { StoryService } from './story.service';

/** A mongoose query chain that resolves to `value`. */
const query = (value: unknown) => {
  const q: any = {
    sort: jest.fn(() => q),
    lean: jest.fn(() => q),
    exec: jest.fn().mockResolvedValue(value),
  };
  return q;
};

const storyRow = {
  _id: 'mongo-1',
  collectionId: 'col-1',
  name: 'Rat - Cat',
  language: 'en',
  storyNo: 2,
  author: 'Dropti Sharma',
  tags: ['STORY', 'L1'],
  imagePath: 'story_images/en/en_S02.png',
  status: 'live',
};
const pageRow = (n: number, extra: object = {}) => ({
  contentIndex: n,
  contentSourceData: [
    {
      language: 'en',
      text: `Page ${n}.`,
      audioUrl: `story_audios/en/en_S02_P0${n}.wav`,
    },
  ],
  ...extra,
});

describe('StoryService', () => {
  let service: StoryService;
  let collections: any;
  let contents: any;

  beforeEach(async () => {
    collections = {
      aggregate: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(() => query(null)),
    };
    contents = {
      find: jest.fn(() => query([])),
    };
    const module = await Test.createTestingModule({
      providers: [
        StoryService,
        { provide: getModelToken(collection.name), useValue: collections },
        { provide: getModelToken(content.name), useValue: contents },
      ],
    }).compile();
    service = module.get(StoryService);
  });

  describe('findById', () => {
    it('returns the story with its pages in reading order, as bucket paths', async () => {
      collections.findOne.mockReturnValue(query(storyRow));
      contents.find.mockReturnValue(query([pageRow(1), pageRow(2)]));
      expect(await service.findById('col-1')).toEqual({
        id: 'col-1',
        language: 'en',
        number: 2,
        title: 'Rat - Cat',
        level: 1,
        author: 'Dropti Sharma',
        imagePath: 'story_images/en/en_S02.png',
        pageCount: 2,
        pages: [
          {
            number: 1,
            text: 'Page 1.',
            audioPath: 'story_audios/en/en_S02_P01.wav',
          },
          {
            number: 2,
            text: 'Page 2.',
            audioPath: 'story_audios/en/en_S02_P02.wav',
          },
        ],
      });
    });

    it('asks for live story collections and their pages sorted by page number', async () => {
      collections.findOne.mockReturnValue(query(storyRow));
      const pages = query([pageRow(1)]);
      contents.find.mockReturnValue(pages);
      await service.findById('col-1');
      expect([
        collections.findOne.mock.calls[0][0],
        contents.find.mock.calls[0][0],
        pages.sort.mock.calls[0][0],
      ]).toEqual([
        { collectionId: 'col-1', tags: 'STORY', status: 'live' },
        { collectionId: 'col-1', contentType: 'Story' },
        { contentIndex: 1 },
      ]);
    });

    it('leaves out the cover and translator when the story has none', async () => {
      collections.findOne.mockReturnValue(
        query({ ...storyRow, imagePath: undefined }),
      );
      contents.find.mockReturnValue(query([pageRow(1)]));
      const story = await service.findById('col-1');
      expect(['imagePath' in story, 'translator' in story]).toEqual([
        false,
        false,
      ]);
    });

    it('is null for an unknown id', async () => {
      expect(await service.findById('nope')).toBeNull();
    });

    it('is null for a story without pages', async () => {
      collections.findOne.mockReturnValue(query(storyRow));
      expect(await service.findById('col-1')).toBeNull();
    });
  });

  describe('findRandom', () => {
    it('samples one live story in the language at the level', async () => {
      await service.findRandom('te', 3);
      expect(collections.aggregate.mock.calls[0][0]).toEqual([
        {
          $match: {
            tags: { $all: ['STORY', 'L3'] },
            language: 'te',
            status: 'live',
          },
        },
        { $sample: { size: 1 } },
        { $project: { _id: 0, collectionId: 1 } },
      ]);
    });

    it('returns the sampled story with its pages', async () => {
      collections.aggregate.mockResolvedValue([{ collectionId: 'col-1' }]);
      collections.findOne.mockReturnValue(query(storyRow));
      contents.find.mockReturnValue(query([pageRow(1)]));
      expect((await service.findRandom('en', 1)).id).toBe('col-1');
    });

    it('is null when the level has no stories', async () => {
      expect(await service.findRandom('en', 4)).toBeNull();
    });
  });
});
