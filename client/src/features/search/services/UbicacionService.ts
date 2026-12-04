import axios from 'axios';
import { Departamento, Terminal } from '../utils/BuscarViajeUtil';
import { PaisRef } from '../../auth/ClientContext';

let cache: Terminal[] | null = null;
let deps: Departamento[] | null = null;

// GET /api/departamentos (el buscador va de departamento a departamento)
export async function listarDepartamentos(): Promise<Departamento[]> {
  if (deps) return deps;
  const { data } = await axios.get<Departamento[]>('/api/departamentos');
  deps = data;
  return data;
}
let paises: PaisRef[] | null = null;

// GET /api/terminales (la lista cambia poco: se guarda en memoria)
export async function listarTerminales(): Promise<Terminal[]> {
  if (cache) return cache;
  const { data } = await axios.get<Terminal[]>('/api/terminales');
  cache = data;
  return data;
}

// GET /api/paises: trae codigo_telefono (sin "+") para armar el teléfono completo
export async function listarPaises(): Promise<PaisRef[]> {
  if (paises) return paises;
  const { data } = await axios.get<PaisRef[]>('/api/paises');
  paises = data;
  return data;
}
