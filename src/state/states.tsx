import { atom } from "jotai";
import DataMarket from "../models/datamarket";

export const datamarketAtom = atom<DataMarket[]>([]);


export const userAtom = atom<any>(null);

export const alertacomercialAtom = atom<boolean>(false);

export const alertaIEDAtom = atom<boolean>(false);

export const datamarketCategoriesAtom = atom<any>([]);

export const datamarketTitleAtom = atom<any>("");
