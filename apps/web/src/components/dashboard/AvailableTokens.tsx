import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { normalizeProviderAccentColor } from "@t3tools/client-runtime/state/provider-instance-display";
import type { EnvironmentId } from "@t3tools/contracts";
import {
  collectLimitAccounts,
  type LimitAccount,
  remainingPercent,
  usageLimitDisplayPercent,
} from "@t3tools/shared/usageLimits";
import { formatResetsIn } from "@t3tools/shared/usageLimitsCopy";
import { useGT, useMessages } from "gt-react";
import { LaptopIcon } from "lucide-react";

import { useClientSettings } from "../../hooks/useSettings";
import { environmentPresentations } from "../../state/presentation";
import { ProviderInstanceIcon } from "../chat/ProviderInstanceIcon";
import { providerClients } from "../settings/providerDriverMeta";
import { barColor, WindowBar } from "../usage/UsageLimits";

interface Computer {
  readonly key: string;
  readonly label: string;
  readonly offline: boolean;
  readonly accounts: LimitAccount[];
}

/** What can be spent right now: an account is as full as its tightest window. */
const spendable = ({ accounts }: Computer) =>
  Math.max(...accounts.map(({ limits }) => Math.min(...limits.windows.map(remainingPercent))));

function AccountLimits({
  account,
  named,
  now,
}: {
  account: LimitAccount;
  named: boolean;
  now: number;
}) {
  const gt = useGT();
  const m = useMessages();
  const showUsed = useClientSettings((settings) => settings.usageLimitsShowUsed);
  const color = normalizeProviderAccentColor(account.accentColor) ?? barColor(account.driver);
  return (
    <div>
      {named && <AccountName account={account} />}
      <div className="grid grid-cols-2 gap-6">
        {account.limits.windows.slice(0, 2).map((window) => (
          <div key={window.id} className="min-w-0">
            <div className="flex items-baseline gap-1.5 text-xs">
              <span className="text-xl font-semibold tabular-nums">
                {usageLimitDisplayPercent(remainingPercent(window), showUsed)}%
              </span>
              <span className="text-muted-foreground">
                {showUsed
                  ? gt({ context: "share of a usage limit" })`used`
                  : gt({ context: "share of a usage limit" })`left`}
              </span>
              <span className="ms-auto truncate font-medium">{window.label}</span>
            </div>
            <WindowBar color={color} window={window} now={now} />
            <div className="truncate text-xs text-muted-foreground">
              {formatResetsIn(window, now, m)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AccountName({ account }: { account: LimitAccount }) {
  const name =
    account.displayName ??
    providerClients.get(account.driver)?.label ??
    account.email ??
    String(account.driver);
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
      <ProviderInstanceIcon
        driverKind={account.driver}
        displayName={name}
        className="size-3.5"
        iconClassName="size-3.5"
      />
      <span className="truncate">{name}</span>
    </span>
  );
}

/** Usage limits by computer, so the user can pick the one with room before starting a chat. */
export function AvailableTokens({
  threads,
  now,
}: {
  threads: readonly EnvironmentThreadShell[];
  now: number;
}) {
  const gt = useGT();
  const presentations = useAtomValue(environmentPresentations.presentationsWithProvidersAtom);
  const used = new Map<EnvironmentId, Set<string>>();
  for (const { environmentId, modelSelection } of threads) {
    const driver = presentations
      .get(environmentId)
      ?.serverConfig?.providers.find(
        ({ instanceId }) => instanceId === modelSelection.instanceId,
      )?.driver;
    if (!driver) continue;
    const drivers = used.get(environmentId);
    if (drivers) drivers.add(driver);
    else used.set(environmentId, new Set([driver]));
  }
  const computers = new Map<string, Computer>();
  const add = (key: string, label: string, offline: boolean, account: LimitAccount) => {
    const computer = computers.get(key) ?? { key, label, offline, accounts: [] };
    computer.accounts.push(account);
    computers.set(key, computer);
  };
  for (const account of collectLimitAccounts(presentations)) {
    if (!account.limits.windows.length) continue;
    for (const { environmentId, label } of account.environments) {
      // A CLI can be signed in on a computer where the user never chats with it.
      if (used.get(environmentId)?.has(account.driver) === false) continue;
      const phase = presentations.get(environmentId)?.connection.phase;
      add(environmentId, label, phase !== "connected", account);
    }
    // An account a usage source reports belongs to no computer.
    if (!account.environments.length) {
      const label = account.sourceLabel ?? gt`Other accounts`;
      add(`source:${label}`, label, false, account);
    }
  }
  const list = [...computers.values()];
  const online = list.filter(({ offline }) => !offline);
  const most = Math.max(0, ...online.map(spendable));
  const fullest = online.filter((computer) => spendable(computer) === most);
  const best = online.length > 1 && most > 0 && fullest.length === 1 ? fullest[0] : null;
  return (
    <section>
      <h2 className="mb-2.5 text-base font-semibold">{gt`Available tokens`}</h2>
      {list.length ? (
        <div className={`grid gap-3.5 ${list.length > 1 ? "@2xl:grid-cols-2" : ""}`}>
          {list.map((computer) => (
            <article
              key={computer.key}
              className="min-w-0 space-y-3 rounded-xl border border-border/60 bg-card p-4 text-card-foreground dark:bg-foreground/5"
            >
              <div className="flex items-center gap-2">
                <LaptopIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <h3 className="truncate text-sm font-semibold">{computer.label}</h3>
                {computer.accounts.length === 1 && <AccountName account={computer.accounts[0]!} />}
                <span className="ms-auto shrink-0 text-xs font-medium">
                  {computer.offline ? (
                    <span className="text-muted-foreground">{gt`Offline`}</span>
                  ) : (
                    computer === best && (
                      <span className="text-success-foreground">{gt`Most left now`}</span>
                    )
                  )}
                </span>
              </div>
              <div
                className={`grid gap-x-8 gap-y-3 ${list.length === 1 && computer.accounts.length > 1 ? "@2xl:grid-cols-2" : ""}`}
              >
                {computer.accounts.map((account) => (
                  <AccountLimits
                    key={account.key}
                    account={account}
                    named={computer.accounts.length > 1}
                    now={now}
                  />
                ))}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{gt`No limits reported yet.`}</p>
      )}
    </section>
  );
}
