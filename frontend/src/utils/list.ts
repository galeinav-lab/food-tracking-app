// A copy of the list with one item moved up (by = -1) or down (by = 1).
export function moveItem<T>(list: T[], index: number, by: number): T[] {
    const copy = [...list];
    const [item] = copy.splice(index, 1);
    copy.splice(index + by, 0, item);
    return copy;
}
