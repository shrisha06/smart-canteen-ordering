pipeline {
  agent any

  parameters {
    string(name: 'DOCKERHUB_USER', defaultValue: 'shrisha06', description: 'Docker Hub username for pushing versioned images')
    booleanParam(name: 'PUSH_IMAGE', defaultValue: false, description: 'Enable after configuring dockerhub-creds in Jenkins')
    booleanParam(name: 'DEPLOY_K8S', defaultValue: false, description: 'Enable when kubectl is configured on Jenkins host')
  }

  environment {
    IMAGE_NAME    = "${params.DOCKERHUB_USER}/smart-canteen-ordering"
    IMAGE_VERSION = "v1.0.${env.BUILD_NUMBER}"
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
      }
    }

    stage('Automated Tests') {
      steps {
        script {
          if (isUnix()) {
            sh 'node tests/smoke.test.js'
          } else {
            bat 'node tests\\smoke.test.js'
          }
        }
      }
    }

    stage('Build Versioned Docker Image') {
      steps {
        script {
          def cmd = "docker build -t ${IMAGE_NAME}:${IMAGE_VERSION} -t ${IMAGE_NAME}:latest ."
          if (isUnix()) {
            sh cmd
          } else {
            bat cmd
          }
        }
      }
    }

    stage('Push Image to Docker Hub') {
      when {
        expression { return params.PUSH_IMAGE }
      }
      steps {
        withCredentials([usernamePassword(credentialsId: 'dockerhub-creds', usernameVariable: 'DOCKER_USER', passwordVariable: 'DOCKER_PASS')]) {
          script {
            if (isUnix()) {
              sh '''
                echo "$DOCKER_PASS" | docker login -u "$DOCKER_USER" --password-stdin
                docker push ${IMAGE_NAME}:${IMAGE_VERSION}
                docker push ${IMAGE_NAME}:latest
              '''
            } else {
              bat '''
                echo %DOCKER_PASS% | docker login -u %DOCKER_USER% --password-stdin
                docker push %IMAGE_NAME%:%IMAGE_VERSION%
                docker push %IMAGE_NAME%:latest
              '''
            }
          }
        }
      }
    }

    stage('Deploy to Kubernetes') {
      when {
        expression { return params.DEPLOY_K8S }
      }
      steps {
        script {
          if (isUnix()) {
            sh """
              kubectl apply -f k8s/deployment.yaml
              kubectl apply -f k8s/service.yaml
              kubectl set image deployment/campusbite-web campusbite=${IMAGE_NAME}:${IMAGE_VERSION}
              kubectl rollout status deployment/campusbite-web
            """
          } else {
            bat """
              kubectl apply -f k8s\\deployment.yaml
              kubectl apply -f k8s\\service.yaml
              kubectl set image deployment/campusbite-web campusbite=${IMAGE_NAME}:${IMAGE_VERSION}
              kubectl rollout status deployment/campusbite-web
            """
          }
        }
      }
    }
  }

  post {
    success {
      echo "Pipeline succeeded! Built image ${IMAGE_NAME}:${IMAGE_VERSION}"
    }
    failure {
      echo "Pipeline failed at stage for build #${env.BUILD_NUMBER}"
    }
  }
}
