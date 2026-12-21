FROM python:3.12-slim
WORKDIR /app
COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ ./
COPY frontend/index.html ./public/index.html
COPY frontend/css/ ./public/css/
COPY frontend/js/ ./public/js/
COPY frontend/data/ ./public/data/
COPY frontend/assets/ ./public/assets/
EXPOSE 8000
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]