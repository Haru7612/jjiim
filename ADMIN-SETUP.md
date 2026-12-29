# 설정 관리자와 음료 메뉴

## 관리자 설정 최초 1회

1. Supabase 프로젝트의 SQL Editor에서 `supabase-admin.sql`을 실행합니다.
2. 결과의 `admin_access_code`를 복사해 박상일 관리자에게만 안전하게 전달합니다. 코드는 최초 생성 시에만 표시됩니다. GitHub, 채팅방, 소스 파일에 저장하지 마세요.
3. 대시보드의 **설정**을 누르고 관리자 코드를 입력합니다. 코드 검증은 기존 팀 접속 코드로 연결된 사용자에게만 허용됩니다.

관리자 코드는 이름의 본인 여부를 확인하는 수단이므로, 박상일 관리자만 보관해야 합니다. 코드가 유출되면 프로젝트 소유자가 `jjiim_private.settings_admin`의 해당 행을 삭제하고 초기화 SQL을 다시 실행해 새 코드를 발급해야 합니다.

웹훅 주소의 조회·변경은 Supabase Edge Function `jjiim-chat`에서 관리자 코드를 검증합니다. GitHub 토큰은 기존처럼 설정한 브라우저에만 저장되므로 해당 브라우저의 접근 권한도 보호하세요.

## 음료 목록 갱신

공식 메뉴 페이지에서 확인한 목록은 `cafe-menus.js`에 저장됩니다. 갱신하려면 Python으로 `update-cafe-menus.py`를 실행하고 생성된 파일을 검토해 배포합니다.

- [스타벅스](https://www.starbucks.co.kr/menu/drink_list.do)
- [매머드커피](https://mmthcoffee.com/sub/menu/list.html)
- [카페봄봄](https://cafebombom.co.kr/theme/nero/subpage/brand/menu_02.php)

매장별 재고와 시즌 운영에 따라 판매 여부가 달라질 수 있습니다. 인기메뉴는 공개 판매 순위가 없어 공식 목록에서 선정한 대표 메뉴입니다.
