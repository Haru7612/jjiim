# 그룹별 Google Chat 알림 설정

GitHub Pages는 정적 화면입니다. Google Chat 웹훅 토큰은 브라우저나 GitHub에 공개하지 않고 Supabase 서버에서 사용합니다.

## 최초 1회 Supabase 설정

1. 기존 `supabase-setup.sql`이 적용된 프로젝트의 **SQL Editor**에서 `supabase-chat.sql`을 실행합니다.
2. Supabase CLI에 로그인하고 해당 프로젝트에 연결합니다. 프로젝트 참조 ID는 `ybjalmtzkhxxwyymbesv`입니다.
3. 저장소 루트에서 다음 PowerShell 명령으로 함수를 배포합니다.

```powershell
supabase login
supabase link --project-ref ybjalmtzkhxxwyymbesv
New-Item -ItemType Directory -Force supabase/functions/jjiim-chat | Out-Null
Copy-Item -LiteralPath jjiim-chat.ts -Destination supabase/functions/jjiim-chat/index.ts
supabase functions deploy jjiim-chat --no-verify-jwt
```

함수는 요청마다 Supabase Auth 세션과 기존 팀 접속 코드로 가입한 멤버 권한을 확인합니다. `--no-verify-jwt`는 게이트웨이 검증을 끄므로 함수 내부의 인증 검사를 제거하지 마세요. 서비스 역할 키는 Supabase 함수 환경 변수에서만 사용합니다.

## 주소 입력과 전송

1. 대시보드에 팀 코드로 연결합니다.
2. **GitHub · 웹훅 설정**에서 기준정보관리팀과 리더그룹의 Google Chat 웹훅 URL을 각각 입력하고 저장합니다.
3. 상단에서 **리더그룹**을 선택하고 음료를 담은 뒤 **주문 확정**을 누릅니다. 해당 그룹의 주문 내역이 리더그룹 웹훅으로 전송됩니다.

주소는 서버에 저장되며 같은 접속 코드로 연결한 팀원이 설정을 변경할 수 있습니다. 그룹별 관리자 권한은 별도로 구분하지 않습니다. 기존 그룹 미표시 주문은 팀원 ID로 그룹을 판단하며 박상일 팀장의 기존 주문은 기준정보관리팀으로 분류합니다.

Google Chat 공간에서 웹훅을 만들려면 [Google 공식 안내](https://developers.google.com/workspace/chat/quickstart/webhooks)를 확인하세요. URL에는 비밀 토큰이 포함되므로 GitHub에 올리지 마세요. 전송 실패 시 주문 확정 기록은 유지됩니다. 웹훅 설정과 Google Chat 공간 권한을 확인한 후 다시 확정할 수 있으며, 재확정하면 알림이 중복될 수 있습니다.
