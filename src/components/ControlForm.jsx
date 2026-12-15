import { useEffect, useRef, useState } from 'react';
import ModuleIcon from './ModuleIcons';
import { api } from '../api/client';
import { todayStr } from '../utils/dates';
import { evaluateMaternalHealth, evaluateFetalHealth } from '../utils/healthEvaluations';
import { MOM_FIELDS, BABY_FIELDS, hasMomReading, hasBabyReading, momDate, babyDate, weekOn } from '../utils/controls';

const TEXT_FIELDS = ['date', 'time', 'doctorName', 'specialty', 'place', 'reason', 'observations', 'recommendations', 'nextAppointment', 'gestationalWeek'];
const NUMBERS = new Set(['gestationalWeek', 'heartRate', 'weightKg', 'uterineHeightCm', 'fetalHeartRate', 'fetalWeightG', 'fetalLengthCm', 'biparietalDiameterMm', 'femurLengthMm', 'abdominalCircumferenceMm']);
const ADD_LABEL = { mom: 'Agregar lectura de mamá', baby: 'Agregar lectura del bebé' };

const MOM_INPUTS = [
  { field: 'bloodPressure', label: 'Presión arterial', hint: 'Ejemplo: 120/80', placeholder: '120/80', pattern: '\\s*\\d{2,3}\\s*[\\/\\-]\\s*\\d{2,3}\\s*', title: 'Escribe la presión así: 120/80' },
  { field: 'heartRate', label: 'Pulso de mamá (lpm)', hint: 'Usual: 60 a 95', type: 'number', min: 40, max: 180 },
  { field: 'weightKg', label: 'Peso (kg)', type: 'number', step: 'any', min: 30, max: 200 },
  { field: 'uterineHeightCm', label: 'Altura uterina (cm)', type: 'number', step: 'any', min: 5, max: 50 },
];
const BABY_INPUTS = [
  { field: 'fetalHeartRate', label: 'Latidos del bebé (lpm)', hint: 'Usual: 120 a 160', type: 'number', min: 60, max: 220 },
  { field: 'fetalWeightG', label: 'Peso estimado (g)', hint: 'Sale en la ecografía', type: 'number', min: 10, max: 6000 },
  { field: 'fetalLengthCm', label: 'Longitud (cm)', hint: 'De cabeza a talón', type: 'number', step: 'any', min: 1, max: 60 },
];
const BIOMETRY = [
  { field: 'biparietalDiameterMm', label: 'Diámetro biparietal (mm)', type: 'number', step: 'any', min: 1, max: 120 },
  { field: 'femurLengthMm', label: 'Longitud del fémur (mm)', type: 'number', step: 'any', min: 1, max: 100 },
  { field: 'abdominalCircumferenceMm', label: 'Circunferencia abdominal (mm)', type: 'number', step: 'any', min: 1, max: 450 },
];
const BABY_SELECTS = [
  { field: 'amnioticFluid', label: 'Líquido amniótico', options: [['normal', 'Normal'], ['bajo', 'Disminuido'], ['aumentado', 'Aumentado']] },
  { field: 'fetalMovements', label: 'Movimientos', options: [['activo', 'Activos'], ['normal', 'Normales'], ['disminuido', 'Disminuidos']] },
  { field: 'fetalPresentation', label: 'Posición', options: [['cefalica', 'Cabeza abajo (cefálica)'], ['podalica', 'De nalgas (podálica)'], ['transversa', 'Atravesado (transversa)']] },
];

const textValue = (field, value) => {
  if (value === null || value === undefined) return '';
  if (field === 'time') return String(value).slice(0, 5);
  if (field === 'date' || field === 'nextAppointment') return String(value).slice(0, 10);
  return NUMBERS.has(field) ? String(Number(value)) : String(value);
};

function initialForm(control, { week, defaultReason }) {
  const all = [...TEXT_FIELDS, ...MOM_FIELDS, ...BABY_FIELDS];
  if (control) {
    const form = Object.fromEntries(all.map((f) => [f, textValue(f, control[f])]));
    // Sin lectura guardada, el día propuesto es hoy: es lo que se está agregando
    form.maternalDate = hasMomReading(control) ? momDate(control) : todayStr();
    form.fetalDate = hasBabyReading(control) ? babyDate(control) : todayStr();
    if (!hasBabyReading(control)) BABY_FIELDS.forEach((f) => { form[f] = ''; });
    return form;
  }
  const today = todayStr();
  return {
    ...Object.fromEntries(all.map((f) => [f, ''])),
    date: today, maternalDate: today, fetalDate: today, gestationalWeek: week ? String(week) : '', specialty: 'Obstetricia', reason: defaultReason,
  };
}

function Input({ field, label, hint, value, onChange, ...rest }) {
  const id = `ctl-${field}`;
  return (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      <input id={id} className="input-field" value={value} onChange={onChange} aria-describedby={hint ? `${id}-hint` : undefined} {...rest} />
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-on-surface-variant">{hint}</p>}
    </div>
  );
}

/**
 * Crea o edita un control prenatal. Cada lectura tiene su fecha y se puede agregar después en el mismo reporte.
 * open: lecturas abiertas al empezar, { mom, baby }.
 */
export default function ControlForm({ control, open, pregnancy, week, defaultReason = 'Control prenatal mensual', onSaved, onCancel }) {
  const lmp = pregnancy?.lastMenstrualPeriod || null;
  const [form, setForm] = useState(() => initialForm(control, { week, defaultReason }));
  const [show, setShow] = useState({ mom: open.mom || (control ? hasMomReading(control) : false), baby: open.baby || (control ? hasBabyReading(control) : false) });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const titleRef = useRef(null);

  // Al editar, el formulario aparece arriba de la lista: se lleva allí a la usuaria
  useEffect(() => {
    if (!control) return;
    titleRef.current?.focus({ preventScroll: true });
    titleRef.current?.scrollIntoView({ block: 'center' });
  }, [control]);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  // Las lecturas que eran del día del control se mueven con él, y la semana se recalcula
  const setDate = (e) => {
    const date = e.target.value;
    setForm((f) => {
      const next = { ...f, date };
      if (!date) return next;
      if (f.maternalDate === f.date) next.maternalDate = date;
      if (f.fetalDate === f.date) next.fetalDate = date;
      const nextWeek = f.date ? weekOn(f, date, lmp) : null;
      if (nextWeek) next.gestationalWeek = String(nextWeek);
      return next;
    });
  };
  const input = (props) => <Input key={props.field} {...props} value={form[props.field]} onChange={set(props.field)} />;

  const readingWeek = (day) => (day && form.date ? weekOn(form, day, lmp) : null);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const has = {
      mom: show.mom && MOM_FIELDS.some((f) => form[f] !== ''),
      baby: show.baby && BABY_FIELDS.some((f) => form[f] !== ''),
    };
    const today = todayStr();
    if ((has.mom && form.maternalDate > today) || (has.baby && form.fetalDate > today)) {
      setError('La fecha de una lectura no puede ser futura. Para una cita que aún no ocurre, deja las lecturas vacías.');
      return;
    }

    const payload = {};
    TEXT_FIELDS.forEach((f) => { payload[f] = form[f] === '' ? null : NUMBERS.has(f) ? Number(form[f]) : form[f]; });
    MOM_FIELDS.forEach((f) => { payload[f] = !has.mom || form[f] === '' ? null : NUMBERS.has(f) ? Number(form[f]) : form[f]; });
    BABY_FIELDS.forEach((f) => { payload[f] = !has.baby || form[f] === '' ? null : NUMBERS.has(f) ? Number(form[f]) : form[f]; });
    payload.maternalDate = has.mom ? form.maternalDate : null;
    payload.fetalDate = has.baby ? form.fetalDate : null;
    payload.controlType = has.mom === has.baby ? 'mixto' : has.mom ? 'mama' : 'bebe';
    payload.maternalAssessment = has.mom
      ? evaluateMaternalHealth({ ...payload, gestationalWeek: readingWeek(form.maternalDate) }, { week }) : null;
    payload.fetalAssessment = has.baby
      ? evaluateFetalHealth({ ...payload, gestationalWeek: readingWeek(form.fetalDate) }, { week, probableDeliveryDate: pregnancy?.probableDeliveryDate }) : null;

    setSaving(true);
    try {
      if (control) await api.updateControl(control.id, payload);
      else await api.createControl(payload);
      await onSaved({
        edited: Boolean(control),
        // Solo se muestra la evaluación de lo que se acaba de agregar
        maternal: control && hasMomReading(control) ? null : payload.maternalAssessment,
        fetal: control && hasBabyReading(control) ? null : payload.fetalAssessment,
      });
    } catch (err) {
      setError(err.message || 'No se pudo guardar el control.');
      setSaving(false);
    }
  };

  const reading = (key, title, dateField, children) => (show[key] ? (
    <fieldset className="p-4 bg-white/70 rounded-[22px] border border-white min-w-0">
      <legend className="float-left mb-3 w-full font-display text-base font-semibold">{title}</legend>
      <div className="clear-both flex flex-col gap-3">
        <div className="sm:max-w-xs">
          <Input
            field={dateField} label={key === 'mom' ? 'Fecha de la lectura de mamá' : 'Fecha de la lectura del bebé'} type="date" required
            value={form[dateField]} onChange={set(dateField)}
            hint={readingWeek(form[dateField]) ? `Semana ${readingWeek(form[dateField])} de gestación` : undefined}
          />
        </div>
        {children}
      </div>
    </fieldset>
  ) : (
    <button type="button" className="btn-secondary" onClick={() => setShow((s) => ({ ...s, [key]: true }))}>{ADD_LABEL[key]}</button>
  ));

  return (
    <form onSubmit={submit} className="card mb-6 flex flex-col gap-4">
      <h2 ref={titleRef} tabIndex={-1} className="font-display text-lg font-semibold flex items-center gap-2 outline-none">
        <ModuleIcon name="steth" className="w-5 h-5 text-primary" /> {control ? 'Editar control' : 'Nuevo control'}
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Input field="date" label="Fecha del control" type="date" required value={form.date} onChange={setDate} />
        {input({ field: 'time', label: 'Hora (opcional)', type: 'time' })}
        {input({ field: 'gestationalWeek', label: 'Semana de gestación', type: 'number', min: 1, max: 43 })}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {input({ field: 'doctorName', label: 'Médico', placeholder: 'Dr(a). Nombre', maxLength: 250 })}
        {input({ field: 'place', label: 'Lugar o IPS', maxLength: 250 })}
        {input({ field: 'reason', label: 'Motivo', maxLength: 250 })}
      </div>

      {reading('mom', 'Lectura de mamá', 'maternalDate', (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{MOM_INPUTS.map(input)}</div>
      ))}
      {reading('baby', 'Lectura del bebé', 'fetalDate', (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">{BABY_INPUTS.map(input)}</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {BABY_SELECTS.map(({ field, label, options }) => (
              <div key={field}>
                <label htmlFor={`ctl-${field}`} className="field-label">{label}</label>
                <select id={`ctl-${field}`} className="input-field" value={form[field]} onChange={set(field)}>
                  <option value="">Sin dato</option>
                  {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                </select>
              </div>
            ))}
          </div>
          <details open={BIOMETRY.some(({ field }) => form[field] !== '') || undefined}>
            <summary className="min-h-11 flex items-center text-sm font-semibold text-primary cursor-pointer">Más medidas de la ecografía</summary>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-1">{BIOMETRY.map(input)}</div>
          </details>
        </>
      ))}

      {[['observations', 'Observaciones y hallazgos'], ['recommendations', 'Recomendaciones del médico']].map(([field, label]) => (
        <div key={field}>
          <label htmlFor={`ctl-${field}`} className="field-label">{label}</label>
          <textarea id={`ctl-${field}`} rows={2} className="input-field" value={form[field]} onChange={set(field)} />
        </div>
      ))}
      <div className="sm:max-w-xs">{input({ field: 'nextAppointment', label: 'Próxima cita', type: 'date' })}</div>

      {error && <p role="alert" className="text-sm font-semibold text-error">{error}</p>}
      <div className="flex flex-col sm:flex-row gap-2">
        <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? 'Guardando...' : control ? 'Guardar cambios' : 'Guardar control'}</button>
        <button type="button" onClick={onCancel} className="btn-secondary flex-1">Cancelar</button>
      </div>
    </form>
  );
}
