// GroupsPage.jsx — "My groups": every group the signed-in user is a member of, and a form for a new one
// (Gruplarım: giriş yapmış kullanıcının üye olduğu tüm gruplar ve yeni grup formu)
import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { GROUP_TYPE_LABELS } from '../groupTypes.js';
import CreateGroupForm from '../components/CreateGroupForm.jsx';

export default function GroupsPage() {
  // undefined = still loading, array = loaded (undefined = yükleniyor, dizi = yüklendi)
  const [groups, setGroups] = useState(undefined);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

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

  // A new group goes to the top of the list without asking the server again
  // (Yeni grup, server'a tekrar sormadan listenin en üstüne eklenir)
  function handleCreated(group) {
    setGroups((current) => [group, ...(current ?? [])]);
    setNotice(`"${group.name}" oluşturuldu. Davet kodu: ${group.inviteCode} — arkadaşlarına gönder.`);
  }

  return (
    <section className="groups-page">
      <h1>Gruplarım</h1>
      <CreateGroupForm onCreated={handleCreated} />
      {notice && <p className="notice">{notice}</p>}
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
                  {GROUP_TYPE_LABELS[group.type]} · {group.memberCount} üye · Kod: {group.inviteCode}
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
