import type { CardAsset } from '../types';

/**
 * Built-in celebration GIFs (Giphy CDN).
 * Only IDs that return HTTP 200 + a real GIF (not the ~239KB "content not available" placeholder).
 * Verified 2026-07-13.
 */
export const BUILTIN_STICKERS: CardAsset[] = [
  { _id: 'gif-party', name: 'Party', category: 'gif', mediaUrl: 'https://media.giphy.com/media/26u4cqiYI30juCOGY/giphy.gif', sortOrder: 1 },
  { _id: 'gif-thumbs-up', name: 'Thumbs Up', category: 'gif', mediaUrl: 'https://media.giphy.com/media/111ebonMs90YLu/giphy.gif', sortOrder: 2 },
  { _id: 'gif-fireworks', name: 'Fireworks', category: 'gif', mediaUrl: 'https://media.giphy.com/media/3o7TKSjRrfIPjeiVyM/giphy.gif', sortOrder: 3 },
  { _id: 'gif-cake', name: 'Cake', category: 'gif', mediaUrl: 'https://media.giphy.com/media/l0HlNQ03J5JxX6lva/giphy.gif', sortOrder: 4 },
  { _id: 'gif-balloons', name: 'Balloons', category: 'gif', mediaUrl: 'https://media.giphy.com/media/xT5LMHxhOfscxPfIfm/giphy.gif', sortOrder: 5 },
  { _id: 'gif-smile', name: 'Smile', category: 'gif', mediaUrl: 'https://media.giphy.com/media/xT9IgG50Fb7Mi0prBC/giphy.gif', sortOrder: 6 },
  { _id: 'gif-dance', name: 'Dance', category: 'gif', mediaUrl: 'https://media.giphy.com/media/YTbZzCkRQCEJa/giphy.gif', sortOrder: 7 },
  { _id: 'gif-excited', name: 'Excited', category: 'gif', mediaUrl: 'https://media.giphy.com/media/l3q2K5jinAlChoCLS/giphy.gif', sortOrder: 8 },
  { _id: 'gif-cat', name: 'Cat', category: 'gif', mediaUrl: 'https://media.giphy.com/media/JIX9t2j0ZTN9S/giphy.gif', sortOrder: 9 },
  { _id: 'gif-hearts', name: 'Hearts', category: 'gif', mediaUrl: 'https://media.giphy.com/media/26tPplGWjN0xLybiU/giphy.gif', sortOrder: 10 },
  { _id: 'gif-congrats', name: 'Congrats', category: 'gif', mediaUrl: 'https://media.giphy.com/media/3oriO0OEd9QIDdllqo/giphy.gif', sortOrder: 11 },
];
