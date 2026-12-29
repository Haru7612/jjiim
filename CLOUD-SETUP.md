# GitHub Pages + Supabase 설정

## 1. Supabase 준비

1. Supabase에서 프로젝트를 생성합니다.
2. Authentication 설정에서 **Allow anonymous sign-ins**를 활성화합니다. 익명 가입 요청에는 사용량 제한을 적용하고, 공개 서비스로 확대할 때는 CAPTCHA 등 남용 방지도 구성하세요.
3. SQL Editor에서 `supabase-setup.sql` 전체를 실행합니다. 마지막 결과의 `team_access_code`를 안전하게 보관하고 팀원에게만 전달하세요. 이미 실행한 경우 코드는 다시 표시되지 않습니다.
4. Project Settings의 API에서 Project URL과 **publishable key**를 확인합니다. `cloud-config.js`의 `url`, `publishableKey`에 입력합니다. secret key와 service_role 키는 입력하지 마세요.

## 2. 기존 데이터 이전

로컬 팀 서버의 최신 데이터를 이전하려면 로컬 입력을 잠시 중단하고 프로젝트 폴더에서 `node prepare-cloud-seed.js`를 실행합니다. 생성된 `.cloud-seed.sql`을 Supabase SQL Editor에서 한 번 실행하세요. 클라우드 데이터가 비어 있을 때만 가져옵니다. 이 파일에는 팀 기록이 포함되므로 GitHub에 올리지 마세요.

## 3. GitHub Pages 배포

`index.html`, `cloud-config.js`, `cloud-merge.js`, `cloud-sync.js`를 같은 폴더에 배포합니다. 저장소 Settings → Pages에서 해당 브랜치와 폴더를 선택합니다. 배포 주소를 팀원에게 공유하고 각자 접속 코드와 본인 이름을 선택하도록 안내하세요.

화면은 약 4초마다 클라우드 변경을 확인합니다. 동시에 다른 항목을 수정하면 병합하고 같은 항목의 충돌은 화면에서 해결합니다. 브라우저를 닫거나 저장소를 지우면 익명 인증 세션이 사라질 수 있으며 접속 코드로 다시 연결할 수 있습니다. 팀 접속 코드가 유출되면 프로젝트 관리자가 멤버 권한과 코드를 교체해야 합니다.

실제 연결 확인은 프로젝트 URL과 공개 키를 입력하고 SQL을 실행한 뒤 두 브라우저에서 투표와 주문 변경을 확인하세요. 기존 사내망 서버는 클라우드 검증이 끝난 뒤 종료할 수 있습니다.
