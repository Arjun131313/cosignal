import type { ShowcaseKind, ShownPicture } from "./database.types";

/** The three pictures an operator can put on their profile, in the order they are asked for. */
export const PROFILE_PICTURES = [
  { kind: "portrait", name: "portrait", example: "For example: Sam Example at a site visit", hint: "A clear, recent photo of you and nobody else." },
  { kind: "logo", name: "logo", example: "For example: Example Homes logo", hint: "Your own business's logo. Not a trade body's, unless it has said you may use it." },
  { kind: "cover", name: "cover photo", example: "For example: finished terrace in Leeds", hint: "A wide photo of your work, with no house numbers, number plates or other people." },
] as const satisfies readonly { kind: ShowcaseKind; name: string; example: string; hint: string }[];

export const pictureSrc = (id: string) => `/app/photos/showcase/${id}`;

/** The first photo of each listing, or one kind of picture for each operator. */
export function firstPicture(pictures: ShownPicture[] | null | undefined, of: { listing: string } | { operator: string; kind: ShowcaseKind }): ShownPicture | undefined {
  return pictures?.find((p) => ("listing" in of ? p.listing_id === of.listing : p.operator_id === of.operator && p.kind === of.kind));
}

/**
 * Where each area sits on the map of the UK, as a longitude and latitude near
 * its middle. Listings give a town and an area, never a street, so the map
 * shows areas only.
 */
export const REGION_POINTS: Record<string, [lng: number, lat: number]> = {
  Scotland: [-4.1, 56.6],
  "North East": [-1.8, 55.0],
  "North West": [-2.8, 54.05],
  "Yorkshire and the Humber": [-1.2, 53.9],
  "East Midlands": [-0.7, 52.95],
  "West Midlands": [-2.2, 52.5],
  Wales: [-3.8, 52.3],
  "East of England": [0.6, 52.2],
  London: [-0.1, 51.5],
  "South East": [-0.6, 51.05],
  "South West": [-3.4, 50.95],
};
