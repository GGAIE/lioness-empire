import {
  tarotRouteLabels,
  type StoryTarotRoute,
} from '../../../../packages/narrative-core/directory';

export function TarotRouteBadge({ route }: { route: StoryTarotRoute }) {
  return (
    <span
      className={`tarot-route-badge tarot-route-badge--${route.toLowerCase()}`}
      data-tarot-route={route}
    >
      {tarotRouteLabels[route]}
    </span>
  );
}
