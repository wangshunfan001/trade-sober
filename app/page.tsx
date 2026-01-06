"use client";

import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { Auth } from '@supabase/auth-ui-react';
import { ThemeSupa } from '@supabase/auth-ui-shared';
import { AlertCircle, Wind, CheckCircle2, History, LogOut, Calendar, TrendingUp } from 'lucide-react';

// --- 类型定义 ---
type AppState = 'IDLE' | 'COUNTDOWN' | 'RECORDING' | 'DONE';

interface Log {
  id: number;
  created_at: string;
  emotion_score: number;
  tags: string[];
  note: string;
}

export default function Home() {
  // --- 全局状态 ---
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<Log[]>([]); // <--- 新增：存储历史记录

  // --- 痛苦按钮的状态 ---
  const [state, setState] = useState<AppState>('IDLE');
  const [timeLeft, setTimeLeft] = useState(60);
  const [emotion, setEmotion] = useState(50);
  const [note, setNote] = useState('');

  // 1. 监听登录状态 & 拉取数据
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
      if (session) fetchLogs(); // 登录成功就拉取数据
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) fetchLogs();
    });

    return () => subscription.unsubscribe();
  }, []);

  // --- 新增：从数据库拉取历史记录 ---
  const fetchLogs = async () => {
    try {
      const { data, error } = await supabase
        .from('emotion_logs')
        .select('*')
        .order('created_at', { ascending: false }); // 按时间倒序
      
      if (error) throw error;
      if (data) setLogs(data);
    } catch (error) {
      console.error('拉取记录失败:', error);
    }
  };

  // 2. 倒计时逻辑
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (state === 'COUNTDOWN' && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && state === 'COUNTDOWN') {
      setState('RECORDING');
    }
    return () => clearInterval(timer);
  }, [state, timeLeft]);

  // --- 动作处理 ---
  
  const handlePanicClick = () => {
    setTimeLeft(10); // 开发测试用10秒，上线前记得改成60
    setState('COUNTDOWN');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;

    try {
      const { error } = await supabase
        .from('emotion_logs')
        .insert([
          { 
            user_id: session.user.id,
            emotion_score: emotion, 
            tags: ['MVP测试'], 
            note: note 
          },
        ]);

      if (error) throw error;
      
      setState('DONE');
      fetchLogs(); // <--- 关键：提交后立刻刷新列表
      
    } catch (error) {
      console.error('保存失败:', error);
      alert('保存出错了');
    }
  };

  const handleReset = () => {
    setState('IDLE');
    setNote('');
    setEmotion(50);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setState('IDLE');
    setLogs([]); // 登出清空数据
  };

  // 辅助函数：格式化时间
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('zh-CN', { 
      month: 'numeric', 
      day: 'numeric', 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  // --- 渲染层 ---

  if (loading) {
    return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-500">Loading...</div>;
  }

  // 登录页
  if (!session) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-slate-900 p-8 rounded-2xl border border-slate-800 shadow-2xl">
          <div className="text-center mb-8">
            <h1 className="text-2xl font-bold text-white mb-2">TradeSober</h1>
            <p className="text-slate-400 text-sm">登录以同步你的情绪快照</p>
          </div>
          <Auth
            supabaseClient={supabase}
            appearance={{
              theme: ThemeSupa,
              variables: {
                default: {
                  colors: { brand: '#9333ea', brandAccent: '#7e22ce' },
                },
              },
            }}
            providers={[]} 
            theme="dark"
          />
        </div>
      </div>
    );
  }

  // 主程序
  return (
    <main className="min-h-screen bg-slate-950 text-slate-200 flex flex-col items-center p-4 relative overflow-y-auto">
      
      {/* 顶部栏 */}
      <div className="w-full max-w-md flex justify-between items-center py-6 mb-8">
        <span className="text-slate-500 font-mono text-sm tracking-widest">TRADESOBER</span>
        <button 
            onClick={handleLogout}
            className="text-xs text-slate-500 hover:text-white transition-colors"
        >
            登出
        </button>
      </div>

      {/* --- 核心交互区 (状态机) --- */}
      <div className="w-full max-w-md min-h-[400px] flex flex-col items-center justify-center">
        
        {state === 'IDLE' && (
          <div className="text-center animate-in fade-in zoom-in duration-500">
            <button
              onClick={handlePanicClick}
              className="group relative flex items-center justify-center w-64 h-64 rounded-full bg-red-600/20 border-4 border-red-500 hover:bg-red-600/30 hover:scale-105 transition-all duration-300 cursor-pointer shadow-[0_0_50px_rgba(239,68,68,0.3)]"
            >
              <div className="absolute inset-0 rounded-full border border-red-500/50 animate-ping opacity-20"></div>
              <div className="flex flex-col items-center space-y-2">
                <AlertCircle size={48} className="text-red-500 group-hover:text-red-400" />
                <span className="text-2xl font-bold text-red-500 tracking-wider">我要上头了</span>
                <span className="text-xs text-red-400/60 uppercase">Panic / Fomo</span>
              </div>
            </button>
            <p className="mt-8 text-slate-400 max-w-xs mx-auto text-sm">
              点击按钮，强制切断你的交易冲动。
            </p>
          </div>
        )}

        {state === 'COUNTDOWN' && (
          <div className="text-center flex flex-col items-center">
            <div className="mb-8 p-4 bg-blue-500/10 rounded-full text-blue-400 animate-bounce">
              <Wind size={32} />
            </div>
            <h2 className="text-6xl font-mono font-bold text-slate-100 mb-4 tabular-nums">
              {timeLeft}s
            </h2>
            <p className="text-xl text-blue-400 font-medium">停下。深呼吸。</p>
            <div className="w-64 h-2 bg-slate-800 rounded-full mt-8 overflow-hidden">
              <div 
                className="h-full bg-blue-500 transition-all duration-1000 ease-linear"
                style={{ width: `${(timeLeft / 10) * 100}%` }}
              ></div>
            </div>
          </div>
        )}

        {state === 'RECORDING' && (
          <div className="w-full bg-slate-900 p-8 rounded-2xl border border-slate-800 shadow-2xl animate-in slide-in-from-bottom-10">
            <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
              <History className="text-purple-500" />
              刚才发生了什么？
            </h2>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-400 flex justify-between">
                  <span>恐惧</span> <span>贪婪</span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={emotion}
                  onChange={(e) => setEmotion(Number(e.target.value))}
                  className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                />
                <div className="flex justify-between text-xs text-slate-500 font-mono">
                  <span>0</span><span>{emotion}</span><span>100</span>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-400">备注</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="写下当下的想法..."
                  className="w-full h-32 bg-slate-950 border border-slate-800 rounded-lg p-3 text-slate-200 focus:ring-2 focus:ring-purple-500 focus:outline-none resize-none"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition-colors"
              >
                归档记录
              </button>
            </form>
          </div>
        )}

        {state === 'DONE' && (
          <div className="text-center animate-in zoom-in duration-300">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-green-500/20 text-green-500 rounded-full mb-6">
              <CheckCircle2 size={40} />
            </div>
            <h2 className="text-3xl font-bold text-white mb-2">记录已保存</h2>
            <button onClick={handleReset} className="text-slate-500 hover:text-white underline underline-offset-4 mt-4">
              返回首页
            </button>
          </div>
        )}
      </div>

      {/* --- 新增：历史记录列表 (只在闲置状态显示) --- */}
      {state === 'IDLE' && logs.length > 0 && (
        <div className="w-full max-w-md mt-16 pb-10 animate-in fade-in slide-in-from-bottom-5 duration-700">
          <h3 className="text-slate-500 font-medium mb-4 flex items-center gap-2 text-sm uppercase tracking-wider">
            <TrendingUp size={16} /> 历史伤痕 ({logs.length})
          </h3>
          <div className="space-y-3">
            {logs.map((log) => (
              <div key={log.id} className="bg-slate-900/50 p-4 rounded-xl border border-slate-800/50 hover:border-slate-700 transition-colors">
                <div className="flex justify-between items-start mb-2">
                  <span className="text-xs text-slate-500 flex items-center gap-1 font-mono">
                    <Calendar size={12} /> {formatDate(log.created_at)}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-mono ${
                    log.emotion_score > 60 ? 'bg-green-500/20 text-green-400' : 
                    log.emotion_score < 40 ? 'bg-red-500/20 text-red-400' : 'bg-blue-500/20 text-blue-400'
                  }`}>
                    指数: {log.emotion_score}
                  </span>
                </div>
                <p className="text-slate-300 text-sm whitespace-pre-wrap">{log.note || "（无备注）"}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}