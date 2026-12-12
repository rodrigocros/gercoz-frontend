'use client';

import type { DraftState, DraftStep } from '@/lib/sheet-payload';
import { nextRowKey } from '@/lib/sheet-payload';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface ProcessTabProps {
  draft: DraftState;
  onChange: (next: DraftState) => void;
}

const blankStep = (): DraftStep => ({
  rowKey: nextRowKey(),
  procedure: '',
  parameter: '',
  controlPoint: '',
  criterion: '',
  responsible: '',
  equipment: '',
  notes: '',
});

const STEP_FIELDS: {
  key: keyof DraftStep;
  label: string;
  required?: boolean;
}[] = [
  { key: 'procedure', label: 'Procedimento', required: true },
  { key: 'parameter', label: 'Parâmetro' },
  { key: 'controlPoint', label: 'Ponto de controle' },
  { key: 'criterion', label: 'Critério' },
  { key: 'responsible', label: 'Responsável' },
  { key: 'equipment', label: 'Equipamento' },
];

export default function ProcessTab({ draft, onChange }: ProcessTabProps) {
  const updateStep = (index: number, patch: Partial<DraftStep>) => {
    onChange({
      ...draft,
      steps: draft.steps.map((step, stepIndex) =>
        stepIndex === index ? { ...step, ...patch } : step,
      ),
    });
  };

  const removeStep = (index: number) => {
    onChange({
      ...draft,
      steps: draft.steps.filter((_, stepIndex) => stepIndex !== index),
    });
  };

  const addStep = () => {
    onChange({ ...draft, steps: [...draft.steps, blankStep()] });
  };

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Processo</h2>

      {draft.steps.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma etapa no processo. Use “Adicionar etapa” para começar.
        </p>
      ) : null}

      <ul className="space-y-4">
        {draft.steps.map((step, index) => {
          const row = index + 1;

          return (
            <li
              key={step.rowKey ?? index}
              className="space-y-3 rounded-lg border border-border p-3"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                {STEP_FIELDS.map((field) => (
                  <div key={field.key} className="space-y-1.5">
                    <Label htmlFor={`step-${field.key}-${index}`}>
                      {field.label} {row}
                    </Label>
                    <Input
                      id={`step-${field.key}-${index}`}
                      className="h-11"
                      required={field.required}
                      aria-required={field.required ? 'true' : undefined}
                      value={step[field.key]}
                      onChange={(event) =>
                        updateStep(index, {
                          [field.key]: event.target.value,
                        })
                      }
                    />
                  </div>
                ))}
              </div>

              <Button
                type="button"
                variant="ghost"
                className="h-11"
                aria-label={`Remover etapa ${row}`}
                onClick={() => removeStep(index)}
              >
                Remover etapa {row}
              </Button>
            </li>
          );
        })}
      </ul>

      <Button type="button" className="h-11" onClick={addStep}>
        Adicionar etapa
      </Button>
    </div>
  );
}
