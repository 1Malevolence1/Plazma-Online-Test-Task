FROM python:3.12-slim
WORKDIR /app
COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ ./
COPY index.html ./public/index.html
COPY css/ ./public/css/
COPY js/ ./public/js/
COPY data/ ./public/data/
COPY assets/ ./public/assets/
EXPOSE 8000
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]