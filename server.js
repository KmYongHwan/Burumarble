// server.js
const express = require('express');
const http = require('http');
const { Server } = require("socket.io");
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, '')));

// [1] GAME DATA (서버가 원본 데이터를 가짐)
const GAME_DATA = {
    map: [
        { name: "출발", type: "start", price: 0, toll: 0 },
        { name: "타이베이", type: "city", price: 5, toll: 2 },
        { name: "황금열쇠", type: "key", price: 0, toll: 0 },
        { name: "베이징", type: "city", price: 8, toll: 4 },
        { name: "마닐라", type: "city", price: 8, toll: 4 },
        { name: "제주도", type: "city", price: 20, toll: 30 },
        { name: "싱가포르", type: "city", price: 10, toll: 7 },
        { name: "황금열쇠", type: "key", price: 0, toll: 0 },
        { name: "카이로", type: "city", price: 10, toll: 7 },
        { name: "이스탄불", type: "city", price: 12, toll: 8 },
        { name: "무인도", type: "island", price: 0, toll: 0 },
        { name: "아테네", type: "city", price: 14, toll: 9 },
        { name: "황금열쇠", type: "key", price: 0, toll: 0 },
        { name: "코펜하겐", type: "city", price: 16, toll: 10 },
        { name: "스톡홀름", type: "city", price: 16, toll: 10 },
        { name: "콩코드", type: "city", price: 20, toll: 30 },
        { name: "취리히", type: "city", price: 18, toll: 11 },
        { name: "황금열쇠", type: "key", price: 0, toll: 0 },
        { name: "베를린", type: "city", price: 18, toll: 11 },
        { name: "몬트리올", type: "city", price: 20, toll: 12 },
        { name: "사회복지", type: "social", price: 0, toll: 0 },
        { name: "부에노스", type: "city", price: 22, toll: 14 },
        { name: "황금열쇠", type: "key", price: 0, toll: 0 },
        { name: "상파울루", type: "city", price: 24, toll: 15 },
        { name: "시드니", type: "city", price: 24, toll: 15 },
        { name: "부산", type: "city", price: 50, toll: 60 },
        { name: "하와이", type: "city", price: 26, toll: 16 },
        { name: "리스본", type: "city", price: 26, toll: 16 },
        { name: "퀸호", type: "city", price: 30, toll: 50 },
        { name: "마드리드", type: "city", price: 28, toll: 17 },
        { name: "우주여행", type: "space", price: 0, toll: 0 },
        { name: "도쿄", type: "city", price: 30, toll: 18 },
        { name: "콜롬비아", type: "city", price: 32, toll: 20 },
        { name: "파리", type: "city", price: 32, toll: 20 },
        { name: "로마", type: "city", price: 32, toll: 20 },
        { name: "황금열쇠", type: "key", price: 0, toll: 0 },
        { name: "런던", type: "city", price: 35, toll: 22 },
        { name: "뉴욕", type: "city", price: 35, toll: 22 },
        { name: "서울기금", type: "tax", price: 0, toll: 0 },
        { name: "서울", type: "city", price: 100, toll: 200 }
    ],
    goldenKeys: [
        { msg: "병원비 지불 (5만원)", amount: -5 },
        { msg: "복권 당첨 (20만원)", amount: 20 },
        { msg: "무인도 탈출권 획득", amount: 0, item: "escape" }, // 기능 미구현, 로그만
        { msg: "과속 위반 (3만원)", amount: -3 },
        { msg: "장학금 수여 (10만원)", amount: 10 }
    ],
    constants: {
        SALARY: 30,
        SPACE_COST: 20,
        COLORS: ['#e74c3c', '#3498db', '#2ecc71', '#f1c40f']
    }
};

// [2] SERVER GAME STATE (게임 상태 저장소)
let gameState = {
    players: [],      // 플레이어 정보
    cityOwners: new Array(40).fill(null),
    currentIndex: 0,  // 현재 턴 플레이어 인덱스
    isGameStarted: false,
    waitingForSpaceMove: false // 우주여행 대기중인지
};

// [3] SOCKET EVENT HANDLERS
io.on('connection', (socket) => {
    console.log(`[Connect] ${socket.id}`);

    // 1. 로그인 (대기실 입장)
    socket.on('login', (nickname) => {
        // 이미 게임 중이면 입장 불가 (단순화)
        if (gameState.isGameStarted) {
            socket.emit('errorMsg', "게임이 이미 진행 중입니다.");
            return;
        }

        const color = GAME_DATA.constants.COLORS[gameState.players.length % 4];
        const newPlayer = {
            id: socket.id,
            name: nickname,
            color: color,
            pos: 0,
            money: 300,
            jail: 0,
            isSpaceTravel: false,
            idx: gameState.players.length
        };
        gameState.players.push(newPlayer);
        
        // 전체에게 대기실 인원 업데이트
        io.emit('lobbyUpdate', gameState.players);
    });

    // 2. 게임 시작
    socket.on('startGame', () => {
        if (gameState.players.length < 2) {
            socket.emit('errorMsg', "최소 2명이 필요합니다.");
            return;
        }
        gameState.isGameStarted = true;
        gameState.currentIndex = 0;
        gameState.cityOwners.fill(null);
        
        io.emit('gameStarted', gameState);
        io.emit('sysMsg', "게임이 시작되었습니다! 첫 번째 플레이어의 턴입니다.");
    });

    // 3. 주사위 굴리기
    socket.on('rollDice', () => {
        // 내 턴인지 확인
        const currentPlayer = gameState.players[gameState.currentIndex];
        if (socket.id !== currentPlayer.id) return; 

        // 주사위 로직
        const d1 = Math.floor(Math.random() * 6) + 1;
        const d2 = Math.floor(Math.random() * 6) + 1;
        // 테스트용: const d1=3, d2=3;
        const isDouble = (d1 === d2);
        const total = d1 + d2;

        io.emit('diceRolled', { d1, d2, total, isDouble, player: currentPlayer.name });

        // 무인도 로직
        if (currentPlayer.jail > 0) {
            if (isDouble) {
                currentPlayer.jail = 0;
                io.emit('sysMsg', `🎲 더블! ${currentPlayer.name} 무인도 탈출!`);
            } else {
                currentPlayer.jail--;
                io.emit('sysMsg', `🎲 탈출 실패. (남은 턴: ${currentPlayer.jail})`);
                
                // 이동 없이 턴 종료
                io.emit('stateUpdate', gameState);
                setTimeout(() => nextTurn(), 1000);
                return; 
            }
        }

        // 이동 처리 (약간의 딜레이 후)
        setTimeout(() => {
            const oldPos = currentPlayer.pos;
            currentPlayer.pos = (currentPlayer.pos + total) % 40;

            // 월급
            if (currentPlayer.pos < oldPos) {
                currentPlayer.money += GAME_DATA.constants.SALARY;
                io.emit('sysMsg', `💰 ${currentPlayer.name} 월급 획득!`);
            }

            io.emit('stateUpdate', gameState);
            handleLanding(currentPlayer, isDouble);
        }, 800);
    });

    // 4. 도시 구매
    socket.on('buyCity', () => {
        const p = gameState.players[gameState.currentIndex];
        if (socket.id !== p.id) return;

        const cell = GAME_DATA.map[p.pos];
        if (cell.type === 'city' && gameState.cityOwners[p.pos] === null) {
            if (p.money >= cell.price) {
                p.money -= cell.price;
                gameState.cityOwners[p.pos] = p.idx;
                io.emit('sysMsg', `🏠 ${p.name}님이 ${cell.name}을(를) 구매했습니다.`);
                io.emit('stateUpdate', gameState);
            }
        }
    });

    // 5. 우주여행 이동 선택
    socket.on('spaceMove', (targetIndex) => {
        const p = gameState.players[gameState.currentIndex];
        if (socket.id !== p.id) return;
        if (!p.isSpaceTravel) return;

        const cost = GAME_DATA.constants.SPACE_COST;
        if (p.money < cost) {
            socket.emit('errorMsg', "돈이 부족합니다.");
            // 여기서 턴을 넘길지 말지는 룰 나름. 일단 턴 종료 시킴
            p.isSpaceTravel = false;
            gameState.waitingForSpaceMove = false;
            io.emit('stateUpdate', gameState);
            nextTurn();
            return;
        }

        // 이동 처리
        p.money -= cost;
        const oldPos = p.pos;
        p.pos = targetIndex;

        // 월급 체크
        if (targetIndex < oldPos) {
            p.money += GAME_DATA.constants.SALARY;
            io.emit('sysMsg', `💰 우주여행으로 지구 한 바퀴! 월급 획득.`);
        }

        p.isSpaceTravel = false;
        gameState.waitingForSpaceMove = false;
        io.emit('sysMsg', `🚀 ${p.name}님이 ${GAME_DATA.map[targetIndex].name}(으)로 이동했습니다.`);
        io.emit('stateUpdate', gameState);

        // 도착 처리
        handleLanding(p, false); // 순간이동은 더블 없음
    });

    // 접속 종료 처리
    socket.on('disconnect', () => {
        console.log(`[Disconnect] ${socket.id}`);
        gameState.players = gameState.players.filter(p => p.id !== socket.id);
        io.emit('lobbyUpdate', gameState.players);
        
        // 게임 중 나갔으면 게임 리셋 (단순화)
        if (gameState.isGameStarted && gameState.players.length < 2) {
            gameState.isGameStarted = false;
            io.emit('sysMsg', "플레이어가 나가서 게임이 종료되었습니다.");
            io.emit('resetGame');
        }
    });
});

// [4] GAME LOGIC HELPERS (서버 내부용)
function handleLanding(p, isDouble) {
    const cell = GAME_DATA.map[p.pos];
    const ownerIdx = gameState.cityOwners[p.pos];

    switch (cell.type) {
        case 'island':
            io.emit('sysMsg', `🏝️ 무인도 도착! 3턴간 갇힙니다.`);
            p.jail = 3;
            // 특수지역은 더블 무시하고 턴 종료
            io.emit('stateUpdate', gameState);
            setTimeout(() => nextTurn(), 1000); 
            return;
        
        case 'space':
            io.emit('sysMsg', `🚀 우주여행 승강장! 다음 턴에 이동합니다.`);
            p.isSpaceTravel = true;
            io.emit('stateUpdate', gameState);
            setTimeout(() => nextTurn(), 1000); 
            return;

        case 'key':
            const k = GAME_DATA.goldenKeys[Math.floor(Math.random() * GAME_DATA.goldenKeys.length)];
            io.emit('sysMsg', `🔑 황금열쇠: ${k.msg}`);
            p.money += k.amount;
            break;

        case 'tax':
            io.emit('sysMsg', `💸 세금 30만원 납부.`);
            p.money -= 30;
            break;

        case 'city':
            if (ownerIdx !== null && ownerIdx !== p.idx) {
                const owner = gameState.players[ownerIdx];
                io.emit('sysMsg', `💸 ${owner.name} 땅입니다. 통행료 ${cell.toll}만 지불.`);
                p.money -= cell.toll;
                owner.money += cell.toll;
            }
            break;
    }

    io.emit('stateUpdate', gameState);

    // 구매 가능 여부 등을 클라이언트가 판단하도록 냅두거나, 서버가 이벤트를 줄 수 있음.
    // 여기서는 클라이언트가 'stateUpdate'를 보고 "내 턴이고 빈 땅이면 구매 버튼 활성화" 등을 처리하게 함.

    // 턴 넘기기 결정
    if (isDouble && p.money >= 0) {
        io.emit('sysMsg', `🎲 더블입니다! 한 번 더!`);
    } else {
        setTimeout(() => nextTurn(), 1500); // 1.5초 뒤 턴 넘김
    }
}

function nextTurn() {
    gameState.currentIndex = (gameState.currentIndex + 1) % gameState.players.length;
    const nextP = gameState.players[gameState.currentIndex];
    
    // 다음 플레이어가 우주여행 상태인지 체크
    if (nextP.isSpaceTravel) {
        gameState.waitingForSpaceMove = true;
        io.emit('sysMsg', `🚀 ${nextP.name}님, 이동할 곳을 선택하세요.`);
    } else {
        gameState.waitingForSpaceMove = false;
        io.emit('sysMsg', `${nextP.name}님의 차례입니다.`);
    }
    
    io.emit('stateUpdate', gameState);
}

server.listen(3000, () => {
    console.log('Server running on port 3000');
});