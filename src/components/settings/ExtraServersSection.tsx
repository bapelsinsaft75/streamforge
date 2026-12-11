import { useEffect, useState, type FormEvent } from 'react';
import { CircleCheck, CircleX, KeyRound, LoaderCircle, PlugZap, Plus, Save, Trash2 } from 'lucide-react';
import { useAddExtraServer, useMediaServerSettings, useRemoveExtraServer, useSaveMediaServer, useTestMediaServer } from '@/hooks/queries';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import type { MediaServerView } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Switch } from '@/components/ui/Switch';
import { ServiceIcon } from '@/components/ui/ServiceIcon';
import { inputCls } from '@/components/ui/Input';
import { t } from '@/i18n';

/** One extra Plex server: edit, switch off or remove it; or, without `srv`, the form to add one. */
function ExtraRow({ srv, onDone }: { srv?: MediaServerView; onDone?: () => void }) {
  const blank = { name: srv?.name ?? '', url: srv?.url ?? '', publicUrl: srv?.publicUrl ?? '', apiKey: '' };
  const [form, setForm] = useState(blank);
  const test = useTestMediaServer();
  const save = useSaveMediaServer();
  const add = useAddExtraServer();
  const remove = useRemoveExtraServer();
  useEffect(() => setForm({ name: srv?.name ?? '', url: srv?.url ?? '', publicUrl: srv?.publicUrl ?? '', apiKey: '' }), [srv?.name, srv?.url, srv?.publicUrl]);

  const dirty = form.name !== blank.name || form.url !== blank.url || form.publicUrl !== blank.publicUrl || !!form.apiKey;
  const failed = srv ? save.error : add.error;
  const err = failed instanceof ApiError ? failed : undefined;
  const busy = test.isPending || save.isPending || add.isPending || remove.isPending;
  const set = (k: keyof typeof form, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    test.reset();
    save.reset();
    add.reset();
  };
  const input = () => ({ type: 'plex' as const, name: form.name.trim(), url: form.url.trim(), publicUrl: form.publicUrl.trim(), apiKey: form.apiKey.trim() || undefined });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (srv) {
      const { type: _type, ...rest } = input();
      const r = await save.mutateAsync({ id: srv.id, ...rest }).catch(() => undefined);
      if (r) setForm((f) => ({ ...f, apiKey: '' }));
    } else {
      const r = await add.mutateAsync(input()).catch(() => undefined);
      if (r) onDone?.();
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className={cn('space-y-3 px-5 py-4', srv && !srv.enabled && 'opacity-70')}>
      <div className="grid gap-3 md:grid-cols-[minmax(120px,0.7fr)_minmax(180px,1.3fr)_minmax(180px,1fr)]">
        <input
          aria-label={t('sec.main.name')}
          className={cn(inputCls, 'h-9')}
          placeholder={t('sec.extra.namePh')}
          value={form.name}
          aria-invalid={err?.field === 'name'}
          onChange={(e) => set('name', e.target.value)}
        />
        <input
          aria-label={t('settings.service.address')}
          className={cn(inputCls, 'h-9')}
          type="url"
          inputMode="url"
          spellCheck={false}
          autoComplete="off"
          placeholder="http://192.168.1.21:32400"
          value={form.url}
          aria-invalid={err?.field === 'url'}
          onChange={(e) => set('url', e.target.value)}
        />
        <div className="relative">
          <KeyRound className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-ink-4" />
          <input
            aria-label={t('sec.main.plexToken')}
            className={cn(inputCls, 'h-9 pl-8 font-mono text-[13px]')}
            type="password"
            autoComplete="new-password"
            spellCheck={false}
            placeholder={srv?.apiKeySet ? t('sec.savedHint', { hint: srv.apiKeyHint ?? '••••' }) : t('sec.main.plexToken')}
            value={form.apiKey}
            aria-invalid={err?.field === 'apiKey'}
            onChange={(e) => set('apiKey', e.target.value)}
          />
        </div>
      </div>
      <input
        aria-label={t('settings.service.publicAddress')}
        className={cn(inputCls, 'h-9')}
        type="url"
        inputMode="url"
        spellCheck={false}
        autoComplete="off"
        placeholder={t('sec.main.publicPh')}
        value={form.publicUrl}
        aria-invalid={err?.field === 'publicUrl'}
        onChange={(e) => set('publicUrl', e.target.value)}
      />
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto min-w-0 text-xs">
          {err ? (
            <span className="text-bad" role="alert">{err.message}</span>
          ) : test.data ? (
            test.data.ok ? (
              <span className="inline-flex items-center gap-1 text-ok"><CircleCheck className="size-3.5" /> {t('settings.service.connected')}{test.data.version ? ` · v${test.data.version}` : ''}</span>
            ) : (
              <span className="inline-flex items-center gap-1 text-bad"><CircleX className="size-3.5" /> {test.data.message}</span>
            )
          ) : srv ? (
            <span className="text-ink-4">{srv.enabled ? t('sec.extra.watching') : t('sec.switchedOff')}</span>
          ) : (
            <span className="text-ink-4">{t('sec.main.plexHint')}</span>
          )}
        </div>
        {srv && (
          <>
            <Switch
              checked={srv.enabled}
              disabled={busy}
              onChange={(v) => save.mutate({ id: srv.id, enabled: v })}
              label={srv.enabled ? t('sec.switchOff', { name: srv.name }) : t('sec.switchOn', { name: srv.name })}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                if (confirm(t('sec.extra.confirmRemove', { name: srv.name }))) remove.mutate(srv.id);
              }}
            >
              <Trash2 className="size-3.5" /> {t('library.dl.remove')}
            </Button>
          </>
        )}
        {!srv && (
          <Button type="button" variant="ghost" size="sm" onClick={onDone}>
            {t('media.cancel')}
          </Button>
        )}
        <Button type="button" size="sm" disabled={busy || !form.url.trim()} onClick={() => test.mutate(srv ? { id: srv.id, ...input() } : input())}>
          {test.isPending ? <LoaderCircle className="size-3.5 animate-spin" /> : <PlugZap className="size-3.5" />}
          {t('sec.sso.test')}
        </Button>
        <Button type="submit" variant="primary" size="sm" disabled={busy || !dirty || (!srv && (!form.name.trim() || !form.url.trim() || !form.apiKey.trim()))}>
          {save.isPending || add.isPending ? <LoaderCircle className="size-3.5 animate-spin" /> : srv ? <Save className="size-3.5" /> : <Plus className="size-3.5" />}
          {srv ? t('common.save') : t('admin.setup.add')}
        </Button>
      </div>
    </form>
  );
}

/** Extra Plex servers that are only watched: their streams and health show, sign-in and stats stay on the main server. */
export function ExtraServersSection() {
  const q = useMediaServerSettings();
  const [adding, setAdding] = useState(false);
  const list = q.data?.extras ?? [];
  return (
    <li>
      <Card>
        <header className="flex flex-wrap items-center gap-3 px-5 py-3">
          <ServiceIcon id="plex" size={28} />
          <div className="min-w-[12rem] flex-1">
            <h3 className="text-[13px] font-semibold">{t('sec.extra.title')}</h3>
            <p className="text-[11px] text-ink-4">{t('sec.extra.hint')}</p>
          </div>
          {!adding && list.length < 5 && (
            <Button size="sm" onClick={() => setAdding(true)}>
              <Plus className="size-3.5" /> {t('sec.extra.add')}
            </Button>
          )}
        </header>
        {(list.length > 0 || adding) && (
          <div className="divide-y divide-line border-t border-line">
            {list.map((s) => <ExtraRow key={s.id} srv={s} />)}
            {adding && <ExtraRow onDone={() => setAdding(false)} />}
          </div>
        )}
      </Card>
    </li>
  );
}
