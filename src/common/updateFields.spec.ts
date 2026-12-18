import { CONTENT_UPDATABLE_FIELDS, pickUpdatableFields } from './updateFields';

describe('pickUpdatableFields', () => {
  it('keeps allowed fields with their values unchanged', () => {
    const body = {
      name: 'n',
      status: 'live',
      tags: ['a'],
      contentSourceData: [{ language: 'en', text: 'hi' }],
    };
    expect(pickUpdatableFields(body, CONTENT_UPDATABLE_FIELDS)).toEqual(body);
  });

  it('drops update operators, dotted paths, prototype keys and system fields', () => {
    const body = JSON.parse(
      '{"name":"n","$set":{"contentId":"x"},"$unset":{"tags":1},' +
        '"__proto__.polluted":"yes","constructor":{"prototype":{"p":1}},' +
        '"contentSourceData.0.text":"x","_id":"abc","contentId":"x","createdAt":"2020","__v":9}',
    );
    expect(pickUpdatableFields(body, CONTENT_UPDATABLE_FIELDS)).toEqual({ name: 'n' });
    expect(({} as any).polluted).toBeUndefined();
  });

  it('ignores inherited properties', () => {
    const body = Object.create({ name: 'inherited' });
    body.status = 'live';
    expect(pickUpdatableFields(body, CONTENT_UPDATABLE_FIELDS)).toEqual({ status: 'live' });
  });

  it('returns an empty object for non-object bodies', () => {
    expect(pickUpdatableFields(null, CONTENT_UPDATABLE_FIELDS)).toEqual({});
    expect(pickUpdatableFields('x', CONTENT_UPDATABLE_FIELDS)).toEqual({});
    expect(pickUpdatableFields([1], CONTENT_UPDATABLE_FIELDS)).toEqual({});
  });
});
