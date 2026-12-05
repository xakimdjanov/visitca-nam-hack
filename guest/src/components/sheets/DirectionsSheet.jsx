import { useTranslation } from 'react-i18next';
import { MapTrifold } from '@phosphor-icons/react';
import { ListGroup, ListRow, Sheet } from '../../ui';
import { directionLinks } from '../meta';

/** "Yo‘l ko‘rsatish" -> choose a map app: Yandex / Google / Apple (G-08). */
export function DirectionsSheet({ item, open, onClose }) {
  const { t } = useTranslation();
  const links = directionLinks(item);
  return (
    <Sheet open={open} onClose={onClose} title={t('directions.title')}>
      {links.length ? (
        <ListGroup>
          {links.map((l) => (
            <ListRow key={l.key} as="a" href={l.href} target="_blank" rel="noreferrer noopener" icon={MapTrifold} title={t(`directions.${l.key}`)} onClick={onClose} />
          ))}
        </ListGroup>
      ) : (
        <p className="py-6 text-center text-subhead text-label-secondary">{t('directions.noCoords')}</p>
      )}
      <p className="mt-3 text-footnote text-label-secondary">{t('directions.estimateNote')}</p>
    </Sheet>
  );
}
