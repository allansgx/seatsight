/**
 * How "sat in" each seat currently looks (0 = empty, 1 = someone seated), written by Audience
 * while people arrive or leave and read by Seats, so a seat's colour changes when its person
 * actually sits down rather than when the store changes.
 */
export const crowdSync = { shown: new Float32Array(0), version: 0 };
