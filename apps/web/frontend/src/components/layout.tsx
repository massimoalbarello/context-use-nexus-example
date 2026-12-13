import { Button } from '@repo/ui/button';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useRef } from 'react';
import tree from '../tree.svg';
import { Icon } from './icons';
export function Header({ children, logout }: { children?: ReactNode; logout?: () => void }) {
  const info = useRef<HTMLDialogElement>(null);
  return (
    <>
      <header>
        <div className="bar">
          <Link className="brand" to={logout ? '/' : '/login'} aria-label="Nexus">
            <img alt="" src={tree} />
            NEXUS
          </Link>
          {children}
          <div className="account-controls">
            <Button
              className="help"
              variant="ghost"
              aria-label="Come funziona"
              onClick={() => info.current?.showModal()}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="9.5" />
                <path d="M9.2 9a2.8 2.8 0 1 1 4.3 2.35c-.97.6-1.5 1-1.5 2.25m0 3.2v.1" />
              </svg>
              Come funziona
            </Button>
            {logout && (
              <Button className="signout" variant="ghost" onClick={logout}>
                Esci
              </Button>
            )}
          </div>
        </div>
      </header>
      <dialog ref={info} id="info" aria-labelledby="about">
        <Button className="round dismiss" aria-label="Chiudi" onClick={() => info.current?.close()}>
          <Icon name="close" />
        </Button>
        <p className="eyebrow">Nexus</p>
        <h2 id="about">Come funziona</h2>
        <h3>
          <Icon name="lock" />
          Accedi con una passkey
        </h3>
        <p>
          Crea un account con il blocco del tuo dispositivo. Per ritrovare le foto usa la stessa
          passkey. Non è previsto il recupero tramite email.
        </p>
        <h3>
          <Icon name="add" />
          Aggiungi le tue foto
        </h3>
        <p>
          Scegli una o più foto. Nexus salva sul server una copia fino a 2560 pixel sul lato lungo.
          Gli originali restano sul dispositivo.
        </p>
        <h3>
          <Icon name="orbit" />
          Esplora gli anelli
        </h3>
        <p>
          Ogni anello corrisponde a un anno. Tocca una foto per aprirla o sfoglia il Rullino. Prima
          del primo caricamento vedi solo un esempio.
        </p>
      </dialog>
    </>
  );
}
export function Intro({ empty }: { empty: boolean }) {
  return (
    <div className="intro">
      <p className="eyebrow">Il tuo Vault</p>
      <h1 id="headline">
        {empty ? (
          <>
            La tua vita.
            <br />
            <em>Come una storia.</em>
          </>
        ) : (
          'Gli Anelli'
        )}
      </h1>
    </div>
  );
}
