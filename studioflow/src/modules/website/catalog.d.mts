export interface Entry { title: string; image: string; href: string; category?: string }
export interface Catalog { photos: Entry[]; works: Entry[] }
export interface Published extends Catalog { revision: string }
export const boardSize: number;
export const imagePath: RegExp;
export function validLocation(value: string, image?: boolean): boolean;
export function validateCatalog(input: unknown): Catalog;
export function escapeHtml(input: string): string;
