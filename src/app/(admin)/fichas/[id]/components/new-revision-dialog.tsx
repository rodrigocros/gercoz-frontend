'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface NewRevisionDialogProps {
  open: boolean;
  isPending?: boolean;
  onCreate: (changeReason: string) => void;
  onOpenChange: (open: boolean) => void;
}

export default function NewRevisionDialog({
  open,
  isPending = false,
  onCreate,
  onOpenChange,
}: NewRevisionDialogProps) {
  const [changeReason, setChangeReason] = useState('');
  const trimmedReason = changeReason.trim();

  const handleOpenChange = (next: boolean) => {
    if (!next) setChangeReason('');
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova revisão</DialogTitle>
        </DialogHeader>

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!trimmedReason) return;
            onCreate(trimmedReason);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="new-revision-reason">Motivo da revisão</Label>
            <Input
              id="new-revision-reason"
              className="h-11"
              required
              aria-required="true"
              value={changeReason}
              onChange={(event) => setChangeReason(event.target.value)}
            />
          </div>

          <DialogFooter>
            <DialogClose render={<Button variant="outline" className="h-11" />}>
              Cancelar
            </DialogClose>
            <Button
              type="submit"
              className="h-11"
              disabled={!trimmedReason || isPending}
            >
              Criar revisão
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
