// GroupsPage.jsx — "My groups": every group the signed-in user is a member of,
// with forms to create a new group or join one with an invite code
// (Gruplarım: giriş yapmış kullanıcının üye olduğu tüm gruplar; yeni grup ve davet koduyla katılma formları)
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { GROUP_TYPE_LABELS } from '../groupTypes.js';
import EmptyState from '../components/EmptyState.jsx';
import GroupIcon from '../components/GroupIcon.jsx';
import CreateGroupForm from '../components/CreateGroupForm.jsx';
import JoinGroupForm from '../components/JoinGroupForm.jsx';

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

  // The server answers the same way when you were already a member, so we check our own list:
  // already there → only refresh its member count, otherwise add it to the top
  // (Zaten üyeysen de server aynı cevabı verir; bu yüzden kendi listemize bakarız:
  //  listedeyse sadece üye sayısını güncelle, değilse en üste ekle)
  function handleJoined(group) {
    const alreadyMember = groups?.some((g) => g.id === group.id);
    setGroups((current) =>
      alreadyMember ? current.map((g) => (g.id === group.id ? group : g)) : [group, ...(current ?? [])],
    );
    setNotice(alreadyMember ? `Zaten "${group.name}" grubunun üyesisin.` : `"${group.name}" grubuna katıldın.`);
  }

  return (
    <section className="groups-page">
      <h1>Gruplarım</h1>
      <div className="group-forms">
        <CreateGroupForm onCreated={handleCreated} />
        <JoinGroupForm onJoined={handleJoined} />
      </div>
      {notice && <p className="notice">{notice}</p>}
      {error && <p className="error">{error}</p>}
      {!error && groups === undefined && <p className="muted">Yükleniyor…</p>}
      {groups?.length === 0 && (
        <EmptyState picture="groups" title="Henüz bir grubun yok">
          Yukarıdan ev, gezi ya da etkinlik için yeni bir grup oluştur. Arkadaşın grubu kurduysa, onun davet kodunu
          yazıp katıl.
        </EmptyState>
      )}
      {groups?.length > 0 && (
        <ul className="group-list">
          {groups.map((group) => (
            // key: React uses it to tell the list items apart (React liste elemanlarını ayırt etmek için kullanır)
            <li key={group.id} className={`card group-card${group.isClosed ? ' closed' : ''}`}>
              <GroupIcon type={group.type} />
              <div className="group-card-text">
                <h2>
                  {/* The whole card opens the group page (kartın tamamı grup sayfasını açar) */}
                  <Link to={`/groups/${group.id}`} className="card-link">
                    {group.name}
                  </Link>
                </h2>
                <p className="muted">
                  {GROUP_TYPE_LABELS[group.type]} · {group.memberCount} üye
                </p>
                {!group.isClosed && <p className="muted group-code">Kod: {group.inviteCode}</p>}
              </div>
              {group.isClosed && <span className="badge">Kapalı</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
