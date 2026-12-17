import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { OrderUnit } from '../../generated/prisma/enums';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateOrderItemDto {
  @IsUUID('all', { message: 'ID varian tidak valid' })
  variantId!: string;

  @IsEnum(OrderUnit, { message: 'Satuan harus METER atau ROLL' })
  unit!: OrderUnit;

  @IsInt({ message: 'Jumlah harus bilangan bulat' })
  @Min(1, { message: 'Jumlah minimal 1' })
  @Max(100000)
  quantity!: number;
}

export class CreateOrderDto {
  @Transform(trim)
  @IsString()
  @Length(2, 100, { message: 'Nama pelanggan harus 2–100 karakter' })
  customerName!: string;

  @Transform(trim)
  @IsString()
  @Matches(/^[0-9+\-\s()]{8,20}$/, {
    message: 'Nomor telepon tidak valid (8–20 digit)',
  })
  customerPhone!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(500, { message: 'Alamat maksimal 500 karakter' })
  customerAddress?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(300, { message: 'Catatan maksimal 300 karakter' })
  note?: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Order minimal berisi satu item' })
  @ArrayMaxSize(30, { message: 'Order maksimal berisi 30 item' })
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items!: CreateOrderItemDto[];
}
