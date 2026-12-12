'use client';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ApproveDialogProps {
  open: boolean;
  revisionNumber: number;
  changeReason: string | null;
  isPending?: boolean;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
}

export default function ApproveDialog({
  open,
  revisionNumber,
  changeReason,
  isPending = false,
  onConfirm,
  onOpenChange,
}: ApproveDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{`Aprovar revisão ${revisionNumber}?`}</DialogTitle>
          <DialogDescription>
            A revisão aprovada atual será substituída.
          </DialogDescription>
        </DialogHeader>

        {changeReason ? (
          <div className="space-y-1">
            <p className="text-sm font-medium">Motivo da revisão</p>
            <p className="text-sm text-muted-foreground">{changeReason}</p>
          </div>
        ) : null}

        <DialogFooter>
          <DialogClose render={<Button variant="outline" className="h-11" />}>
            Cancelar
          </DialogClose>
          <Button className="h-11" disabled={isPending} onClick={onConfirm}>
            Confirmar aprovação
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
