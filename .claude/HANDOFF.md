# yc-young-adults — Codex Handoff (v0.6.0)

## 현재 상태
- 브랜치 `main`, 최신 커밋: "청년부 명단 페이지 추가"
- 저장소: https://github.com/max2guy/yc-young-adults (Public)
- 배포: https://max2guy.github.io/yc-young-adults/

## 방금 수정한 내용
- `roster.html` 신규: 청년부 명단(화면 표시는 학생부/직장부 2단, DB 키는 `학생`/`직장인` 그대로, 이름 가나다순). 학생은 학교, 직장인은 직장 이름·직업. 공통은 이름·전화번호·생일·주소
- `index.html`: "명단" 카드 추가, 목록은 연도별 → 분류별로 표시
- `database.rules.json`, `firebase.json` 신규: DB 규칙을 저장소에서 관리
- DB 경로 `members/학생`, `members/직장인`

## 중요: 명단은 현재 공개 상태
- 사용자가 "처음 자료를 모을 때는 공개하고 나중에 잠근다"고 결정함 (2026-12-24)
- `members`는 누구나 읽기·쓰기·삭제 가능. 화면의 삭제 핀은 화면에서만 막는 장치
- 수집이 끝나면 잠글 것. 방법 후보: (1) Google 로그인 + 허용 계정만 규칙 적용, (2) 암호 입력 + 클라이언트 암호화
- 급히 닫으려면 `database.rules.json`의 `members` 읽기·쓰기를 false로 바꾸고 배포 (페이지는 "불러오지 못했습니다" 표시)
- DB 값은 신뢰하지 말 것: 화면에는 `textContent`로만 넣음 (`innerHTML` 금지)

## 프로젝트 개요
- 순수 정적 HTML/CSS/JS (빌드 없음), Firebase Realtime Database `yc-young-adults-default-rtdb`
- 중고등부 사이트(`yc-young-2026`)의 DB와는 별개. 섞지 말 것

## 주요 파일
- `index.html` — 자료실 허브. `RESOURCES` 배열에 추가, `date` 앞 4자리로 연도 분류
- `roster.html` — 청년부 명단 (단일 파일). 삭제 핀은 중고등부 명단과 동일
- `roster.html` 목록은 2단 이름 버튼, 누르면 프로필 시트(`showProfile`), 번호 저장은 vCard(`saveContact`: iOS는 열기, 안드로이드는 다운로드, 아이폰 카톡은 외부 브라우저로, 갤럭시 카톡은 `intent:` INSERT로 연락처 직접 열기 — 삼성 인터넷에서는 intent가 안 됨, 실기기 확인). 2026-12-24 아이폰·안드로이드 실기기와 카카오톡 경로 동작 확인됨(사용자). 사용자가 목록 모양은 그대로 두길 원함
- 청년 전용 주소: `ieum.html`(카톡 미리보기 제목 포함, `roster.html`로 바로 이동). `roster.html`의 돌아가기 버튼은 **`?from=hub`(자료실 카드)에서만** 보임. 주소 앞부분만 열면 자료실은 여전히 열리므로 접근 제한은 아님
- **첫 화면은 탭 없는 원래 연락처**(학생부/직장부). 버튼 두 개 `📒 정상적인 연락처`(`#mode-normal`) / `🎉 Fun Mode`(`#mode-fun`) — "정상적인"이라는 말이 사용자 의도의 핵심이니 줄이지 말 것. Fun Mode에서만 혈맹·결맹·띠맹·출몰지역 탭
- 화면에 보이는 "명단"은 **"연락처"**로 부름(사용자 확정). `join.html` 동의 문구의 "명단"은 사용자가 정한 문구라 그대로
- 상단 탭 `명단 / 혈맹 / 결맹`(결맹=MBTI, 사용자 확정): 첫 화면은 기존 명단 그대로. 혈맹·MBTI는 학생부+직장부를 합쳐 `renderGroups()`가 묶음(빈 값·`모름`은 "미정" 묶음, MBTI는 사람이 있는 유형만). 사용자가 2026-12-29 요청한 재미 기능, 이름은 "혈맹"
- 교역자: 세 번째 구분 `members/교역자`(직분 `role`), 녹색 헤더 오른쪽 아래에 표시(`renderPastors`). 총 인원은 청년만, 혈맹·결맹 묶음에는 포함. `join.html`에는 교역자 선택지를 넣지 않음(명단 페이지의 추가/수정에서만)
- 모아 보기 디자인(귀여운 스타일): 혈맹=방울 마스코트 `dropSvg`, 결맹·띠맹=동물 이모지, 개인 아바타는 이름 해시로 생성 `avatarSvg`(성별 중립 유지). **띠맹** 탭은 생일에서 `zodiacOf`로 계산(음력 설 기준, 생일은 양력으로 간주). 그림 문자열은 코드 고정값만 `innerHTML`에 넣고 DB 값은 `textContent`
- 결맹 탭: 사용자가 준 "MBTI별 성경 인물" 표를 `MBTIS`(유형·키워드·동물·인물·근거)에 그대로 사용, 4개 분류(`MBTI_GROUPS`)로 16유형 모두 표시(빈 유형은 작게). 프로필 MBTI 줄에도 닮은 인물 표시. 문구 수정은 사용자 확인 후
- 성경 인물 삽화: 직접 그린 SVG `bibleSvg(type)`(설정 `BIBLE_ART`, 소품 `PROPS`). **결맹 카드에만** 사용. 사람 얼굴(프로필·모아 보기)에는 넣지 않음(사용자 확정 2026-12-29), 사람은 동글 아바타/이니셜
- 몬스터 도감 카드(`dexCard`, **출몰지역 탭에서 친구를 누를 때만** 카드 단독 표시(`shown.dex`). 일반 프로필에는 넣지 않음): 사용자 규칙 — 체력=출생연도, 공격력=전화 뒷 4자리, 민첩성=가운데 4자리, 방어력=월일(5/30→530), 거룩력=성경 구절 장·절(5:28→528). 특성=혈액형, 기술=찬양·음식, 필살기=MBTI 성경 인물(`SPECIAL_MOVES`, 이름은 Claude 제안)
- 출몰지역 탭과 도감 카드에서만 이름에 "몬"을 붙임(`monName`, 사용자 제안). 연락처·vCard·다른 탭은 원래 이름
- 출몰지역 탭(분포도, 사용자가 "동네맹"에서 이름 변경): `regionOf(address)`가 주소 글자에서 읍·면(연천) 또는 시 이름만 읽음. `townMap()`은 직접 그린 연천 약도(외부 지도·지오코딩에 주소를 보내지 않음, 핀 없이 읍·면 인원수만). 지명 추가는 `EUPMYEON`·`CITY`. 결맹 카드 근거 위에 "나와 비슷한 성경인물" 표시
- 약도: **둥글고 귀여운 처음 모양**(`LAND_PATH`, 사용자 선호 2026-12-29 — 실제 외곽선처럼 각지게 바꾸지 말 것). 읍·면은 대략의 자리, 연천 밖 지역은 `CITY_AT` 위·경도로 실제 방향의 섬(`placeIslands`). "그 밖"은 섬 없이 카드만
- 화면에 보이는 이름은 **청년부 이음 도감**(2026-12-29 사용자 확정). 파일명·DB 경로·동의 문구의 "명단"은 그대로
- `join.html` — 카톡으로 보내는 본인 정보 입력 페이지. 보낸 항목의 `{type,key,record}`를 localStorage `ycRosterEntry`에 저장해 본인이 다시 고칠 수 있음(자기 항목만 읽고 씀, 명단을 잠그면 저장된 사본으로 채움). 화면 순서는 안내 → 개인정보 동의 → 입력 → 완료, 동의 일시는 `agreedAt`. 혈액형(`blood`)·MBTI(`mbti`)·학생부 학년(`grade`)·성경구절(`verse`)·찬양(`praise`)·음식(`food`) 포함. 항목은 `roster.html`의 `TYPES`와 맞출 것
- `2026-summer-retreat-survey.html`, `2026-homecoming-survey.html` — 설문 + `#admin` 결과 화면
- `*-plan*.pdf` + `pdf-viewer.html` — 계획서

## 입력 자동 정리
- 전화번호·생일 자동 하이픈: `formatPhone`, `formatBirthday`, `autoHyphen` (`join.html`, `roster.html`에 같은 코드, 함께 수정할 것)

## 다음으로 할 수 있는 작업
- 자료 수집 후 명단 잠금
- 명단 내보내기(CSV) 등 필요 시 추가

## 빌드 & 배포
- 페이지: `git push origin main` → GitHub Pages 자동 배포
- DB 규칙: `firebase deploy --only database --project yc-young-adults` (전체 규칙을 덮어쓰므로 설문 경로 2개를 유지할 것)
