import { PropertyCategory, PropertyQuery } from './api.models';

const TYPE_MAP: Array<[RegExp, string]> = [
  [/apartamento/, 'apartamento'],
  [/piso/, 'piso'],
  [/loft/, 'loft'],
  [/casa rural/, 'casa rural'],
  [/casa/, 'casa'],
  [/atico|ático/, 'ático'],
  [/duplex|dúplex/, 'dúplex'],
  [/chalet/, 'chalet'],
  [/habitacion|habitación/, 'habitación'],
  [/garaje|garajes/, 'garaje'],
  [/local/, 'local'],
  [/oficina/, 'oficina'],
  [/nave/, 'nave'],
  [/terreno|solar/, 'terreno'],
  [/camping/, 'camping'],
];

export class CategoryQueryMapper {
  static toQuery(selected: PropertyCategory | null, categories: PropertyCategory[]): PropertyQuery {
    if (!selected) return { propertyType: 'piso', operation: 'alquiler', locality: 'Ronda' };

    const ancestors = this.getAncestors(selected, categories);
    const text = [...ancestors, selected].map((category) => `${category.name} ${category.slug}`).join(' ').toLocaleLowerCase('es');
    const result: PropertyQuery = { locality: 'Ronda' };
    const type = TYPE_MAP.find(([pattern]) => pattern.test(text))?.[1];
    if (type) result.propertyType = type;
    if (/alquil|rent/.test(text)) result.operation = 'alquiler';
    if (/compr|vent|buy|sale/.test(text)) result.operation = 'venta';
    return result;
  }

  private static getAncestors(selected: PropertyCategory, categories: PropertyCategory[]): PropertyCategory[] {
    const ancestors: PropertyCategory[] = [];
    let parentId = selected.parentId;
    const seen = new Set<number>();
    while (parentId !== null && !seen.has(parentId)) {
      seen.add(parentId);
      const parent = categories.find((category) => category.id === parentId);
      if (!parent) break;
      ancestors.unshift(parent);
      parentId = parent.parentId;
    }
    return ancestors;
  }
}
