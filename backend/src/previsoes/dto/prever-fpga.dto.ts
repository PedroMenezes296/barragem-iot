import { ArrayMaxSize, ArrayMinSize, IsArray, IsNumber } from 'class-validator';

export class PreverFpgaDto {
  @IsArray()
  @ArrayMinSize(14)
  @ArrayMaxSize(14)
  @IsNumber({}, { each: true })
  entradas!: number[];
}
