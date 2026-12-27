import React, { useState, useEffect } from 'react';
import Card from './common/Card';
import { View } from '../types';
import { getWordsDueForReview, storageMessages } from '../services/reviewService';

interface DashboardProps {
  onViewChange: (view: View) => void;
}

const FeatureCard: React.FC<{ title: string; description: string; icon: React.ReactNode; onClick: () => void; badge?: number; }> = ({ title, description, icon, onClick, badge }) => (
  <Card onClick={onClick} className="h-full relative">
    <span className="flex flex-col items-start h-full">
      <span className="bg-blue-100 text-blue-600 p-3 rounded-lg mb-4">
        {icon}
      </span>
      <span className="text-lg font-semibold text-slate-800 mb-2">{title}</span>
      <span className="text-sm text-slate-500 flex-grow">{description}</span>
      {badge !== undefined && badge > 0 && (
        <span className="absolute top-4 right-4 bg-red-700 text-white text-xs font-bold min-w-6 px-1.5 h-6 rounded-full flex items-center justify-center">
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </span>
  </Card>
);

const Dashboard: React.FC<DashboardProps> = ({ onViewChange }) => {
  const [state, setState] = useState(getWordsDueForReview);
  const reviewCount = state.words.length;

  useEffect(() => {
    const refresh = () => setState(getWordsDueForReview());
    window.addEventListener('storage', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  return (
    <div>
      <h2 className="text-3xl font-bold text-slate-800 mb-2">欢迎使用您的雅思领航员</h2>
      <p className="text-slate-500 mb-8">让我们一起提高您的英语技能。请选择一个模块开始。</p>

      {!state.ok && <p role="alert">{storageMessages[state.issue]}</p>}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-5">
        <FeatureCard
          title="词汇构建"
          description="学习与话题相关的高分雅思必备词汇。"
          icon={<VocabularyIcon />}
          onClick={() => onViewChange(View.Vocabulary)}
        />
        <FeatureCard
          title="词汇复习"
          description={reviewCount > 0 ? `今日有 ${reviewCount} 个词汇需要复习。` : "巩固已学词汇，加强长期记忆。"}
          icon={<ReviewIcon />}
          onClick={() => onViewChange(View.Review)}
          badge={reviewCount}
        />
        <FeatureCard
          title="语法修正"
          description="检查您的句子并获得即时的语法错误反馈。"
          icon={<GrammarIcon />}
          onClick={() => onViewChange(View.Grammar)}
        />
        <FeatureCard
          title="写作助手"
          description="根据雅思官方标准评估您的作文并获得提升建议。"
          icon={<WritingIcon />}
          onClick={() => onViewChange(View.Writing)}
        />
        <FeatureCard
          title="口语练习"
          description="通过AI生成的话题模拟雅思口语考试进行练习。"
          icon={<SpeakingIcon />}
          onClick={() => onViewChange(View.Speaking)}
        />
      </div>
    </div>
  );
};


const VocabularyIcon = () => (
    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v11.494m-9-5.747h18M5.45 12a6.75 6.75 0 1113.1 0 6.75 6.75 0 01-13.1 0z" />
    </svg>
);
const ReviewIcon = () => (
    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
);
const GrammarIcon = () => (
    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
);
const SpeakingIcon = () => (
    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
    </svg>
);
const WritingIcon = () => (
    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.536L16.732 3.732z" />
    </svg>
);

export default Dashboard;