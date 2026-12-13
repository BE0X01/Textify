import { screen, type Rectangle } from 'electron';

export type WindowPlacement = {
    bounds: Rectangle;
    maximized: boolean;
};

export const minimumSize = { minWidth: 500, minHeight: 320 };

export function restoreBounds(placement?: WindowPlacement): Partial<Rectangle> {
    const bounds = placement?.bounds;
    if (!bounds || ![bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isSafeInteger) ||
        bounds.width < minimumSize.minWidth || bounds.height < minimumSize.minHeight) {
        return {};
    }
    const { workArea } = screen.getDisplayMatching(bounds);
    const width = Math.min(bounds.width, workArea.width);
    const height = Math.min(bounds.height, workArea.height);
    return {
        width,
        height,
        x: Math.max(workArea.x, Math.min(bounds.x, workArea.x + workArea.width - width)),
        y: Math.max(workArea.y, Math.min(bounds.y, workArea.y + workArea.height - height)),
    };
}
