import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const source = readFileSync(new URL('../selected/places.js', import.meta.url), 'utf8');
const locate = new Function(`${source}\nreturn locate;`)() as (place: { address: string }) => { city: string };

it.each([
  ['奈良県大和郡山市北郡山町211-3', '大和郡山市'],
  ['愛知県蒲郡市栄町3-30', '蒲郡市'],
  ['福岡県小郡市大板井町1', '小郡市'],
  ['山口県山口市小郡黄金町1-1', '山口市'],
  ['福島県郡山市堤下町1-2', '郡山市'],
  ['岐阜県郡上市八幡町島谷1', '郡上市'],
  ['北海道余市郡余市町入舟町1', '余市郡余市町'],
  ['奈良県高市郡明日香村平田1', '高市郡明日香村'],
  ['兵庫県神崎郡市川町西川辺1', '神崎郡市川町'],
  ['山梨県西八代郡市川三郷町岩間1', '西八代郡市川三郷町'],
  ['神奈川県横浜市西区みなとみらい3-2-1', '横浜市'],
  ['東京都大田区羽田空港1-1-4', '大田区'],
  ['三重県四日市市安島2-5-3', '四日市市']
])('finds the city in %s', (address, city) => {
  expect(locate({ address }).city).toBe(city);
});
