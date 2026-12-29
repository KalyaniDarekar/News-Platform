import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import apiService from '../../services/api';
import NotFoundPage from './NotFoundPage';

export default function ArticleShareRedirectPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;

    apiService.getArticleByShareCode(code).then((result) => {
      if (!active) return;
      if (result.data?.slug) {
        navigate(`/article/${encodeURIComponent(result.data.slug)}`, { replace: true });
      } else {
        setNotFound(true);
      }
    });

    return () => {
      active = false;
    };
  }, [code, navigate]);

  if (notFound) return <NotFoundPage />;

  return (
    <div className="container-editorial" style={{ padding: '4rem 1rem', textAlign: 'center' }}>
      Opening shared story…
    </div>
  );
}
