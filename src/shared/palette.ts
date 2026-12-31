export const HOLD_COLOURS = ['#fd613f', '#ffd03b', '#19baa2', '#3974c5', '#cf76de', '#e64276'] as const;
export const COLOUR_NAMES = ['Poppy', 'Gold', 'Mint', 'Ocean', 'Lilac', 'Berry'] as const;
export const ROPE_GRADES = ['5.6', '5.7', '5.8', '5.9', '5.10a', '5.10c', '5.11a', '5.11c', '5.12a'];
export const isRoped = (zoneId: string) => ['lead', 'rope', 'auto'].includes(zoneId) || zoneId.startsWith('tower-');
export function gradeLabel(zoneId: string, grade: number) {
  return isRoped(zoneId) ? ROPE_GRADES[grade] : 'V' + grade;
}
