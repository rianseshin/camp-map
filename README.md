# 슬기로운 차박생활 지도

[슬기로운 차박생활](https://blog.naver.com/rianse)의 2020년 이후 장소 후기를 검색하는 정적 웹앱입니다. [지도 열기](https://rianseshin.github.io/camp-map/) 사진과 본문 발췌의 권리는 원저작자에게 있습니다. 공개 저장소에 올리기 전에 사진과 발췌문을 재게시할 권한 및 네이버 이용 조건을 확인하세요.

## GitHub Pages 무료 배포

1. GitHub에 로그인하고 **New repository**에서 이름을 `camp-map`으로 정합니다. 무료 플랜에서는 Public을 선택합니다. README, .gitignore, License를 추가하지 않고 빈 저장소를 만듭니다.
2. 저장소의 **Settings → Pages → Build and deployment → Source**에서 **GitHub Actions**를 선택합니다. **Settings → Actions → General**에서 GitHub 제공 Actions를 허용하고 저장소 정책이 워크플로의 contents 쓰기와 main 브랜치로의 자동 푸시를 허용하는지 확인합니다.
3. ZIP을 풀고 README.md가 보이는 폴더에서 아래 명령을 실행합니다. 숨김 폴더 `.github`도 포함해야 하며, 사진이 많아 Git 명령이나 GitHub Desktop을 권장합니다. YOUR_ID를 본인 계정으로 바꾸고 GitHub 인증을 완료하세요.

```bash
git init -b main
git add .
git commit -m "Publish camp map"
git remote add origin https://github.com/YOUR_ID/camp-map.git
git push -u origin main
```

4. **Actions → Update and publish**에서 build와 publish의 성공을 확인합니다. 첫 푸시는 동봉된 JSON과 사진으로 배포합니다. Pages 설정을 나중에 켰다면 **Run workflow**를 실행하세요. 접속 주소는 `https://YOUR_ID.github.io/camp-map/`입니다. 실제 주소는 **Settings → Pages**에도 표시됩니다.
5. iPhone Safari에서 배포 주소를 열고 공유 → 홈 화면에 추가 → 웹 앱으로 열기(표시되는 경우) → 추가를 선택하세요. Android Chrome은 메뉴 → 홈 화면에 추가를 사용합니다. 설치 후에는 브라우저 주소창 없이 열립니다. 원문과 웹앱 갱신에는 인터넷이 필요합니다. 즐겨찾기는 브라우저·기기별로 저장되며 사이트 데이터를 삭제하면 사라집니다.

## 업데이트와 점검

- 매일 한국 시간 06:17(UTC 21:17)에 기본 브랜치에서 실행됩니다. GitHub 사정에 따라 지연될 수 있고, 공개 저장소에 60일간 활동이 없으면 예약이 중지될 수 있습니다. Actions에서 다시 활성화하세요.
- 전체 공개 목록을 페이지별로 읽어 categoryNo 또는 parentCategoryNo가 40인 글을 찾습니다. 하위 43·69가 포함됩니다. 기존 글은 재사용하고 새 글과 제목이 바뀐 글은 본문을 다시 읽습니다. 목록에서 사라진 글과 미사용 사진은 제거합니다. 변경이 있을 때만 자동 커밋 후 site/를 배포합니다. 일반 push와 수동 실행은 변경 여부와 무관하게 배포합니다.
- 본문 편집이나 추출 규칙 수정 후 **Run workflow → Re-read all public articles**를 선택하세요. 이미 저장된 사진은 재사용합니다. 사진도 바꾸려면 로컬에서 해당 WebP를 지우고 아래 전체 갱신 후 결과를 커밋하세요.
- 추출 실패, 지역 미확정, 수집량 10% 초과 감소, 검증 오류 시 기존 배포를 유지합니다. Actions 로그에서 글 번호를 확인하고 `fixes.json`을 수정한 뒤 다시 실행하세요. 예시 형식은 `{"123":{"region":"경기","sub":"양평","type":"노지"},"456":false}`입니다. false는 제외입니다. 네이버 화면 구조 변경 시 collect.py의 목록·본문 선택자를 확인하세요. 비공개 전환 전의 사진은 과거 Git 커밋에 남을 수 있습니다.

## 로컬 실행

동봉 데이터로 바로 실행할 때는 Python 3에서 `python -m http.server 3000 --directory site`를 실행하고 http://localhost:3000/ 을 여세요. site/index.html을 파일로 직접 열면 JSON 요청이 제한될 수 있습니다. 별도로 제공하는 camp-map.html은 단독 실행용이며 자동 갱신되지 않습니다.

수집에는 Python 3.12, curl이 필요합니다. 아래 명령은 macOS/Linux 기준입니다.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python collect.py
python verify.py
# 본문 전체 재처리가 필요한 경우
FULL=1 python collect.py
python verify.py
# 상위 폴더에 독립 실행 파일 생성
python portable.py
```

## 검색 검증

배포 전에 python verify.py와 node test_search.cjs로 지역 정보, 유형, 태그, 검색 조건을 검사합니다. 예를 들어 경기도/포천 노지, 포천시 노지, 경기도포천노지는 같은 결과를 표시합니다. 장소명 검색에는 첨부 지도 명칭도 포함됩니다.

## 해석과 출처

- logNo 하나당 후기 한 건입니다. 제목, 첨부 지도, 여러 지역을 소개하는 글의 소제목에서 지역을 추출합니다. 한 글의 모든 관련 지역은 locations에 시도와 시군구 쌍으로 기록합니다. 지도와 지역 통계에서는 해당 권역마다 한 번씩 집계하며 전체 건수와 결과 목록에서는 글당 한 번만 셉니다. fixes.json에서 locations를 직접 지정할 수 있습니다. 재방문 후기는 각각 집계합니다. 계절과 연도는 발행일 기준이며 3~5월이 봄입니다.
- 노지·스텔스차박 등 명시적인 키워드, 캠핑장·야영장·글램핑 등 시설명, 분류와 본문을 조합합니다. 요약은 본문에서 경관·이용 정보가 있는 문장을 추출합니다. 자동 분류와 태그에는 오류가 있을 수 있습니다. 현장 야영 허용 여부는 별도 확인하세요.
- 지도 버블은 다른 지역으로 바꾸기 쉽게 지역 조건만 제외한 건수입니다. 통계와 추천은 모든 필터가 적용됩니다. 특징 태그는 모두 일치하는 후기를 찾습니다. 원문 링크는 모바일 네이버 블로그입니다.
- 지도 데이터는 [통계청 2013 시도 경계, southkorea-maps](https://github.com/southkorea/southkorea-maps/blob/master/kostat/2013/json/skorea_provinces_geo_simple.json)를 축약한 탐색용 도식입니다. 일부 섬은 생략했습니다. 배너는 [양주 리온캠핑장 후기](https://m.blog.naver.com/rianse/224435698713)의 대표 사진입니다.
