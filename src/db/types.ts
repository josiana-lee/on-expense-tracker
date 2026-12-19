import type { ColorTheme } from '../data/themes';

/** UUIDv7 문자열. 모든 테이블의 PK. */
export type ID = string;

/** 통화 최소단위 정수. KRW는 지수 0이라 그냥 '원'.
 *  브랜드 타입인 이유는 소수점 금액이 컴파일 단계에서 걸리게 하기 위해서다. */
export type Minor = number & { readonly __brand: 'Minor' };

/** 기기 로컬 달력일 'YYYY-MM-DD'. UTC 아님. */
export type DateStr = string;

/** 기기 로컬 시각 'HH:mm'. 표시 전용. */
export type TimeStr = string;

/** Date.now() 기준 epoch ms. */
export type Epoch = number;

export type TxType = 'expense' | 'income';

export function toMinor(won: number): Minor {
  const v = Math.round(won);
  if (!Number.isSafeInteger(v)) throw new RangeError('amount out of safe integer range');
  return v as Minor;
}

export interface ExpenseRecord {
  id: ID;
  date: DateStr;
  time: TimeStr;
  amount: Minor;
  /** 기록 시점 카테고리에서 복사한 스냅샷. 카테고리를 나중에 입금으로 바꿔도
   *  과거 기록의 부호가 뒤집히지 않게 한다. */
  type: TxType;
  categoryId: ID;
  /** 세부항목은 id가 아니라 이름 문자열 스냅샷. 사용자가 subs 배열을 편집해도
   *  과거 기록이 깨지지 않는다. */
  subLabel?: string;
  paymentMethodId: ID;
  memo?: string;

  /** 스케줄로 기록을 자동 생성하던 시절의 흔적. 지금은 아무도 쓰지 않는다 —
   *  저장해둔 지출은 사용자가 탭할 때만 기록을 만들고, 그 기록에는 이 두
   *  필드가 붙지 않는다.
   *
   *  둘의 조합이 유니크 인덱스였고, catch-up이 여러 번 돌아도 중복이 안
   *  생기게 막는 역할이었다. 필드와 인덱스를 남겨둔 이유는 db.ts에 적혀
   *  있다: 지우려면 이미 깔린 기기의 DB 버전을 올려야 하는데 얻는 게 없다. */
  recurringRuleId?: ID;
  occurrenceDate?: DateStr;

  /** 할부. 한 번의 결제를 회차 수만큼의 행으로 나눠 넣고, 그 행들이
   *  installmentId를 공유한다.
   *
   *  파생 계산이 아니라 실제 행으로 만드는 이유: 달력·예산·카드 청구액·검색·
   *  통계가 전부 "그 날짜의 행을 더한다"로 되어 있다. 한 행에 개월수만
   *  달아두고 읽는 쪽에서 나누게 하면 그 여섯 군데가 모두 할부를 알아야 하고,
   *  한 군데만 빠뜨려도 숫자가 조용히 틀린다. 게다가 이번 달 달력이 지난
   *  11개월치 행까지 끌어와야 한다. 행으로 만들어두면 읽는 쪽은 손댈 게 없다.
   *
   *  대신 쓰는 쪽이 묶음을 책임진다 — 한 회차를 지우면 전부 지워야 한다.
   *  db/installments.ts가 그 규칙을 갖고 있다. */
  installmentId?: ID;
  /** 1부터. 화면에 "2/3"으로 보여준다. */
  installmentNo?: number;
  installmentMonths?: number;
  /** 나눠 담기 전 결제 총액. 회차 금액을 다 더하면 이 값이 된다. */
  installmentTotal?: Minor;

  /** 다른 가계부 파일에서 가져온 기록이면, 같은 가져오기에서 나온 기록끼리 같은
   *  값이다. 되돌리기가 "이 가져오기에서 온 것만" 지울 수 있게 하는 표시이고,
   *  손으로 적은 기록에는 없다. 인덱스가 아니라서 Dexie 버전은 올리지 않았다 —
   *  찾는 건 몇 번 안 되고, 그때 훑으면 된다. */
  importId?: ID;

  createdAt: Epoch;
  updatedAt: Epoch;
}

export interface CategoryRecord {
  /** 프리셋은 presetKey와 같은 값, 사용자 생성은 uuidv7(). */
  id: ID;
  presetKey?: string;
  type: TxType;
  name: string;
  colorHex: string;
  /** SVG path의 d 속성. 24x24 viewBox 기준. */
  iconPath: string;
  subs: string[];
  visibleOnHome: boolean;
  sortOrder: number;
  /** 과거 기록의 참조를 지키기 위해 카테고리는 하드 삭제하지 않는다. */
  archived: boolean;
  /** 앱 업데이트로 프리셋 카탈로그에서 빠진 항목. */
  deprecated?: boolean;
  /** 사용자가 직접 고친 필드 이름들. 여기 있는 필드는 프리셋 업데이트가 건드리지 않는다. */
  customizedFields: string[];
  /** 이 카테고리로 마지막에 낸 결제수단. 입력 화면에서 이 카테고리를 고르면
   *  결제수단 기본값이 여기로 바뀐다 — 교통비는 늘 체크카드로 내는 사람도
   *  매번 카드를 다시 누를 필요가 없어진다. 삭제된 결제수단을 가리킬 수
   *  있으므로(archivePaymentMethod는 이 필드를 정리하지 않는다) 읽는 쪽이
   *  지금 고를 수 있는 목록에 있는지 반드시 확인한다 — 정리는 쓰는 쪽이
   *  아니라 읽는 쪽 책임이다. */
  lastPaymentMethodId?: ID;
  createdAt: Epoch;
  updatedAt: Epoch;
}

export type PaymentKind = 'cash' | 'credit' | 'debit';

export interface PaymentMethodRecord {
  id: ID;
  presetKey?: string;
  kind: PaymentKind;
  name: string;
  tag?: string;
  colorHex: string;
  accountId?: ID;

  /** 신용카드 전용. 결제일만으로는 결제/미결제를 가를 수 없어 사용기간을 직접 받는다. */
  paymentDay?: number;
  statementStartDay?: number;
  statementEndDay?: number;
  performanceThreshold?: Minor;

  sortOrder: number;
  archived: boolean;
  createdAt: Epoch;
  updatedAt: Epoch;
}

export interface AccountRecord {
  id: ID;
  name: string;
  kind: 'cash' | 'checking' | 'savings' | 'investment' | 'other';
  /** 은행 연동이 없으므로 사용자가 입력한 스냅샷이다. 지출로 자동 차감하지 않는다. */
  balance: Minor;
  balanceAsOf: DateStr;
  sortOrder: number;
  archived: boolean;
  createdAt: Epoch;
  updatedAt: Epoch;
}

export interface BudgetRecord {
  id: ID;
  period: 'month' | 'week';
  scope: 'total' | 'category';
  /** total이면 '*' 센티널. undefined를 쓰면 복합 인덱스에서 레코드가 통째로 빠진다. */
  categoryId: ID | '*';
  /** 경계를 저장해 둔다. 월 시작일 설정을 바꿔도 과거 예산의 의미가 소급되지 않는다. */
  periodStart: DateStr;
  periodEnd: DateStr;
  amount: Minor;
  createdAt: Epoch;
  updatedAt: Epoch;
}

export interface BudgetAlertRecord {
  id: ID;
  budgetId: ID;
  threshold: number;
  firedAt: Epoch;
}

export interface RecurringRuleRecord {
  id: ID;
  name: string;
  amount: Minor;
  type: TxType;
  categoryId: ID;
  subLabel?: string;
  paymentMethodId: ID;
  memo?: string;

  /** Orders the list so the templates actually used drift to the front. */
  lastUsedAt?: Epoch;

  /** 입력 탭 금액 시트에 칩으로 띄울지. 없으면 표시로 친다 — 스케줄을 쓰던
   *  시절에 만든 규칙은 이 필드가 없는데, 업데이트 한 번에 쓰던 게 조용히
   *  사라지는 쪽이 하나 더 보이는 쪽보다 나쁘다. isTemplateVisible()로 읽어라. */
  visibleOnHome?: boolean;

  createdAt: Epoch;
  updatedAt: Epoch;

  /* Written by the scheduled version of this feature, which was removed. Kept
     optional so a backup made before that still restores instead of failing
     validation; nothing reads them. */
  interval?: 'weekly' | 'monthly' | 'yearly';
  dayOfMonth?: number;
  weekday?: number;
  monthOfYear?: number;
  startDate?: DateStr;
  endDate?: DateStr;
  nextRunDate?: DateStr;
  lastRunDate?: DateStr;
  mode?: 'auto' | 'remind';
  active?: boolean;
}

export interface SettingsRecord {
  id: 'app';
  /** 1~31. 그 달에 없는 날(31일인데 4월 등)이면 그 달 말일에 시작한다. */
  monthStartDay: number;
  /** 0(일) ~ 6(토) */
  weekStartDay: number;
  defaultPaymentMethodId?: ID;
  baseCurrency: 'KRW';
  reminderEnabled: boolean;
  reminderTime?: TimeStr;
  themeMode: 'light' | 'dark' | 'system';
  /** 색 테마. themeMode(밝게/어둡게)와는 별개의 축이다 — 어느 색을 골라도
   *  밝은 모드와 어두운 모드가 각각 있다. 이 기능이 생기기 전에 만들어진
   *  설정 행에는 없으므로 optional이고, 읽는 쪽에서 기본값을 준다. */
  colorTheme?: ColorTheme;
  /** 외화 환산에 쓸 환율을 인터넷에서 받아도 되는가. **없으면 아직 안 물어본 것**이고(처음 외화
   *  칩을 누를 때 묻는다), true는 허용, false는 직접 입력만 쓴다. 환율 조회와 사용 통계(lib/analytics.ts)가
   *  인터넷에 접속하는 두 자리라 각자 사용자가 정하게 한다 — db/fxRates.ts 참고. 이 기능이 생기기 전의 설정
   *  행에는 없으므로 optional이다. */
  fxLookup?: boolean;
  budgetAlertThresholds: number[];
  updatedAt: Epoch;
}

export interface TombstoneRecord {
  /** 삭제된 레코드의 id를 그대로 쓴다. */
  id: ID;
  table: string;
  deletedAt: Epoch;
  /** 지운 행의 원본. **더 이상 쓰지 않는다** — 휴지통/실행취소 화면을 위해
   *  두었던 것인데 그 화면을 만들지 않기로 했고, 쓰지 않는 사본은 백업
   *  파일마다 같이 실려 나갈 뿐이다. 새로 지우는 행에는 붙지 않고,
   *  pruneTombstones가 이미 붙어 있는 것을 걷어낸다.
   *  타입에 남겨둔 이유는 예전 백업에 이 필드가 들어 있기 때문이다 —
   *  빼버리면 복원 검증이 그 파일을 거부한다. */
  payload?: unknown;
}

export type MetaKey =
  | 'deviceId'
  | 'presetVersion'
  /** 입력 화면 기본 노출 목록을 어디까지 제안했는지. presetVersion과 따로 두는
   *  이유는 seed.ts에 적어뒀다 — 복원이 presetVersion만 0으로 되돌린다. */
  | 'homeVisibleDefaults'
  | 'installedAt'
  /** v18까지 쓰던 "마지막 가져오기" 한 줄. 이제 쓰지 않는다(목록은 기록에 붙은 importId에서
   *  만든다). 옛 백업에 들어 있을 수 있어서 복원이 버리지 않게 남겨둔다. */
  | 'lastImport'
  /** 가져온 파일들의 지문 — importers/imported.ts. 같은 파일을 또 넣지 않게 알아보는 용도. */
  | 'importedFiles'
  /** 가져온 기록의 제목(내역)을 세부항목에서 메모로 옮겼다는 표시 — importers/migrate.ts. */
  | 'importedTitlesMoved'
  | 'lastBackupAt'
  | 'lastBackupReminderAt';

export interface MetaRecord {
  key: MetaKey;
  value: unknown;
  updatedAt: Epoch;
}
