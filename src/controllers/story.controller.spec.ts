import { HttpStatus } from '@nestjs/common';
import { StoryController } from './story.controller';
import {
  ResourceNotFoundException,
  ValidationException,
} from 'src/common/exceptions/api.exceptions';

jest.mock('src/auth/auth.guard', () => ({ JwtAuthGuard: class {} }));

const story = {
  id: 'col-1',
  title: 'Rat - Cat',
  pages: [{ number: 1, text: 'Hi.' }],
};

/** A Fastify reply that records what was sent. */
const reply = () => {
  const r: any = { status: jest.fn(() => r), send: jest.fn(() => r) };
  return r;
};

describe('StoryController', () => {
  let service: { findRandom: jest.Mock; findById: jest.Mock };
  let controller: StoryController;

  beforeEach(() => {
    service = {
      findRandom: jest.fn().mockResolvedValue(story),
      findById: jest.fn().mockResolvedValue(story),
    };
    controller = new StoryController(service as any);
  });

  describe('GET /story/random', () => {
    it('sends one story for the language and level', async () => {
      const res = reply();
      await controller.random(res, 'en', '1');
      expect([
        service.findRandom.mock.calls[0],
        res.status.mock.calls[0][0],
        res.send.mock.calls[0][0],
      ]).toEqual([
        ['en', 1],
        HttpStatus.OK,
        { status: 'success', data: story },
      ]);
    });

    it('rejects a missing language', async () => {
      await expect(
        controller.random(reply(), undefined, '1'),
      ).rejects.toBeInstanceOf(ValidationException);
    });

    it('rejects a level outside 1 to 4', async () => {
      await expect(
        controller.random(reply(), 'en', '5'),
      ).rejects.toBeInstanceOf(ValidationException);
    });

    it('names every invalid field', async () => {
      const err = await controller
        .random(reply(), 'English', 'two')
        .catch((e) => e);
      expect(
        err.getResponse().errors.map((e: { field: string }) => e.field),
      ).toEqual(['language', 'level']);
    });

    it('is not found when the level has no stories', async () => {
      service.findRandom.mockResolvedValue(null);
      await expect(
        controller.random(reply(), 'te', '4'),
      ).rejects.toBeInstanceOf(ResourceNotFoundException);
    });
  });

  describe('GET /story/:id', () => {
    it('sends the story', async () => {
      const res = reply();
      await controller.byId(res, 'col-1');
      expect(res.send.mock.calls[0][0]).toEqual({
        status: 'success',
        data: story,
      });
    });

    it('is not found for an unknown id', async () => {
      service.findById.mockResolvedValue(null);
      await expect(controller.byId(reply(), 'nope')).rejects.toBeInstanceOf(
        ResourceNotFoundException,
      );
    });
  });

  it('sits behind the JWT guard', () => {
    const guards = Reflect.getMetadata('__guards__', StoryController);
    expect(guards?.length).toBe(1);
  });
});
