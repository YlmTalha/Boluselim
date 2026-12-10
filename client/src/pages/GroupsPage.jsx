// GroupsPage.jsx — "My groups": every group the signed-in user is a member of
// (Gruplarım: giriş yapmış kullanıcının üye olduğu tüm gruplar)
import { useEffect, useState } from 'react';
import { api } from '../api.js';

// The API sends the type in English; the page shows it in Turkish
// (API türü İngilizce gönderir; sayfa Türkçe gösterir)
export const GROUP_TYPE_LABELS = {
  house: 'Ev',
  trip: 'Seyahat',
  event: 'Etkinlik',
  other: 'Diğer',
};

export default function GroupsPage() {
  // undefined = still loading, array = loaded (undefined = yükleniyor, dizi = yüklendi)
  const [groups, setGroups] = useState(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    // "ignore" stops a late answer from updating a page we already left
    // ("ignore", geç gelen bir cevabın artık ayrıldığımız sayfayı güncellemesini engeller)
    let ignore = false;
    api('/groups')
      .then((list) => {
        if (!ignore) setGroups(list);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, []);

  return (
    <section>
      <h1>Gruplarım</h1>
      {error && <p className="error">{error}</p>}
      {!error && groups === undefined && <p className="muted">Yükleniyor…</p>}
      {groups?.length === 0 && (
        <p className="muted">Henüz bir grubun yok. Yeni bir grup oluştur ya da davet koduyla katıl.</p>
      )}
      {groups?.length > 0 && (
        <ul className="group-list">
          {groups.map((group) => (
            // key: React uses it to tell the list items apart (React liste elemanlarını ayırt etmek için kullanır)
            <li key={group.id} className="card group-card">
              <div>
                <h2>{group.name}</h2>
                <p className="muted">
                  {GROUP_TYPE_LABELS[group.type]} · {group.memberCount} üye
                </p>
              </div>
              {group.isClosed && <span className="badge">Kapalı</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
