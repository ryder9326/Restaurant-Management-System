import {
  ApiResponse,
  Ingredient,
  UpsertIngredientRequest,
} from '../types';
import { apiRequest } from './apiConfig';

interface BackendNguyenLieuDTO {
  maNguyenLieu: string;
  tenNguyenLieu: string;
  donViTinh: string;
  luongTon: number;
  hanSuDung?: string | null;
  maNVQuanLy?: string | null;
  tenNVQuanLy?: string | null;
  danhSachNhaCungCap?: string[] | null;
}

interface BackendPageResponse<T> {
  content?: T[];
  items?: T[];
  data?: T[];
}

function extractList(
  pageData: BackendPageResponse<BackendNguyenLieuDTO> | BackendNguyenLieuDTO[]
): BackendNguyenLieuDTO[] {
  if (Array.isArray(pageData)) return pageData;
  return pageData?.content ?? pageData?.items ?? pageData?.data ?? [];
}

function mapBackendToIngredient(dto: BackendNguyenLieuDTO): Ingredient {
  return {
    code: dto.maNguyenLieu,
    name: dto.tenNguyenLieu,
    unit: dto.donViTinh,
    stockQuantity: Number(dto.luongTon) || 0,
    expiryDate: dto.hanSuDung ?? null,
    managerCode: dto.maNVQuanLy ?? null,
    managerName: dto.tenNVQuanLy ?? null,
    suppliers: Array.isArray(dto.danhSachNhaCungCap)
      ? dto.danhSachNhaCungCap
      : [],
  };
}

export async function getIngredients(): Promise<ApiResponse<Ingredient[]>> {
  const res = await apiRequest<
    BackendPageResponse<BackendNguyenLieuDTO> | BackendNguyenLieuDTO[]
  >('/inventory/ingredients?page=0&size=200&sortBy=maNguyenLieu', {
    method: 'GET',
  });

  return {
    ...res,
    data: extractList(res.data).map(mapBackendToIngredient),
  };
}

export async function createIngredient(
  payload: UpsertIngredientRequest
): Promise<ApiResponse<Ingredient>> {
  const res = await apiRequest<BackendNguyenLieuDTO>('/inventory/ingredients', {
    method: 'POST',
    body: {
      maNguyenLieu: payload.code.trim().toUpperCase(),
      tenNguyenLieu: payload.name.trim(),
      donViTinh: payload.unit.trim(),
      luongTon: Number(payload.stockQuantity),
      hanSuDung: payload.expiryDate || null,
      maNVQuanLy: payload.managerCode?.trim() || null,
      danhSachNhaCungCap: payload.suppliers ?? [],
    },
  });

  return {
    ...res,
    data: mapBackendToIngredient(res.data),
  };
}

export async function updateIngredient(
  code: string,
  payload: UpsertIngredientRequest
): Promise<ApiResponse<Ingredient>> {
  const res = await apiRequest<BackendNguyenLieuDTO>(
    `/inventory/ingredients/${encodeURIComponent(code)}`,
    {
      method: 'PUT',
      body: {
        maNguyenLieu: code,
        tenNguyenLieu: payload.name.trim(),
        donViTinh: payload.unit.trim(),
        luongTon: Number(payload.stockQuantity),
        hanSuDung: payload.expiryDate || null,
        maNVQuanLy: payload.managerCode?.trim() || null,
        danhSachNhaCungCap: payload.suppliers ?? [],
      },
    }
  );

  return {
    ...res,
    data: mapBackendToIngredient(res.data),
  };
}

export async function importIngredientStock(
  code: string,
  quantity: number
): Promise<ApiResponse<Ingredient>> {
  const res = await apiRequest<BackendNguyenLieuDTO>(
    `/inventory/ingredients/${encodeURIComponent(code)}/import?quantity=${encodeURIComponent(String(quantity))}`,
    {
      method: 'PATCH',
    }
  );

  return {
    ...res,
    data: mapBackendToIngredient(res.data),
  };
}

export async function addIngredientSupplier(
  code: string,
  supplierName: string
): Promise<ApiResponse<Ingredient>> {
  const res = await apiRequest<BackendNguyenLieuDTO>(
    `/inventory/ingredients/${encodeURIComponent(code)}/suppliers?supplierName=${encodeURIComponent(supplierName.trim())}`,
    {
      method: 'POST',
    }
  );

  return {
    ...res,
    data: mapBackendToIngredient(res.data),
  };
}
