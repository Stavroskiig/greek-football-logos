export type Sport = 'FOOTBALL' | 'VOLLEYBALL';
export type Gender = 'MEN' | 'WOMEN';

export interface League {
    id: string;
    name: string;
    level: number;
    sport?: Sport;
    gender?: Gender;
}
