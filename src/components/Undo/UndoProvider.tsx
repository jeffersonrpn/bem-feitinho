"use client";

import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { Button, IconButton, Snackbar } from "@mui/material";

const NOTICE_MILLISECONDS = 8000;

type Notice = {
  text: string;
  /** Puts things back. The notice has the button "Desfazer" with it. */
  undo?: () => Promise<void>;
};

type Removal = {
  /** What disappears from the screen right away. */
  id: string;
  text: string;
  errorText: string;
  /** The page that shows the notice. Leaving it ends the time to undo. */
  path: string;
  commit: () => Promise<void>;
};

type UndoContextValue = {
  removedIds: string[];
  say: (notice: Notice) => void;
  /**
   * Hides something now and only deletes it when the notice closes, so
   * "Desfazer" never needs to rebuild anything. Closing the app in the
   * meantime may keep the item, which is the safe side.
   */
  remove: (removal: Removal) => void;
};

const UndoContext = createContext<UndoContextValue | null>(null);

export function useUndo() {
  const value = useContext(UndoContext);

  if (!value) {
    throw new Error("useUndo needs an UndoProvider.");
  }

  return value;
}

export function UndoProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const pending = useRef<Removal & { from: string }>(undefined);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [notice, setNotice] = useState<Notice & { key: number }>();
  const [isOpen, setIsOpen] = useState(false);

  function say(next: Notice) {
    setNotice((current) => ({ ...next, key: (current?.key ?? 0) + 1 }));
    setIsOpen(true);
  }

  function restore(id: string) {
    setRemovedIds((current) => current.filter((item) => item !== id));
  }

  /** Deletes what is waiting, because there is no more time to undo it. */
  async function commitPending() {
    const removal = pending.current;

    if (!removal) {
      return;
    }

    pending.current = undefined;

    try {
      await removal.commit();
    } catch {
      restore(removal.id);
      say({ text: removal.errorText });
    }
  }

  function remove(removal: Removal) {
    void commitPending();
    pending.current = { ...removal, from: pathname };
    setRemovedIds((current) => [...current, removal.id]);
    say({
      text: removal.text,
      undo: async () => {
        pending.current = undefined;
        restore(removal.id);
      },
    });
  }

  const finishPending = useEffectEvent(() => {
    if (pending.current) {
      setIsOpen(false);
      void commitPending();
    }
  });

  const handlePageChange = useEffectEvent((path: string) => {
    const removal = pending.current;

    // A quick click can come before this first runs, still on the old page.
    if (removal && path !== removal.path && path !== removal.from) {
      finishPending();
    }
  });

  useEffect(() => handlePageChange(pathname), [pathname]);

  useEffect(() => {
    // The browser may close a hidden page without another warning.
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        finishPending();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  function close() {
    setIsOpen(false);
    void commitPending();
  }

  return (
    <UndoContext value={{ removedIds, say, remove }}>
      {children}
      <Snackbar
        key={notice?.key}
        open={isOpen}
        autoHideDuration={NOTICE_MILLISECONDS}
        onClose={(_, reason) => {
          if (reason !== "clickaway") close();
        }}
        message={notice?.text}
        action={
          <>
            {notice?.undo && (
              <Button
                color="secondary"
                onClick={() => {
                  setIsOpen(false);
                  void notice.undo?.().catch(() =>
                    say({ text: "Não foi possível desfazer." }),
                  );
                }}
              >
                Desfazer
              </Button>
            )}
            <IconButton
              aria-label="Fechar aviso"
              color="inherit"
              onClick={close}
            >
              ×
            </IconButton>
          </>
        }
        // Above the main button of the home page.
        sx={{ bottom: { xs: 104, sm: 104 } }}
      />
    </UndoContext>
  );
}

/** Hides its content while it waits to be deleted. */
export function Removable({ id, children }: { id: string; children: ReactNode }) {
  return useUndo().removedIds.includes(id) ? null : children;
}
