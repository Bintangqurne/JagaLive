# Hugging Face Space (Docker, CPU) untuk layanan model judol JagaLive. Lihat ml/judol/space/README.md.
FROM python:3.11-slim
RUN useradd -m -u 1000 user
WORKDIR /app
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu \
 && pip install --no-cache-dir "transformers>=4.45" numpy
COPY --chown=user . /app
USER user
ENV JUDOL_HOST=0.0.0.0 JUDOL_PORT=7860 HF_HOME=/tmp/hf
EXPOSE 7860
CMD ["python", "server.py"]
